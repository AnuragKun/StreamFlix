package com.netflix.streamingservice.service;

import com.netflix.streamingservice.dto.StreamingResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.stereotype.Service;
import software.amazon.awssdk.core.ResponseInputStream;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.GetObjectRequest;
import software.amazon.awssdk.services.s3.model.GetObjectResponse;
import software.amazon.awssdk.services.s3.presigner.S3Presigner;
import software.amazon.awssdk.services.s3.presigner.model.GetObjectPresignRequest;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.time.Duration;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Slf4j
public class StreamingService {

    private final S3Client s3Client;
    private final S3Presigner s3Presigner;
    private final RedisTemplate<String, String> redisTemplate;

    @Value("${aws.s3.bucket-name}")
    private String bucketName;

    @Value("${aws.s3.presigned-url-expiry}")
    private long presignedUrlExpiry;

    /*
    Get streaming info for a movie.

    OLD approach (broken):
        Generated a presigned URL to master.m3u8 on S3.
        Problem: master.m3u8 has RELATIVE paths like "1080p/playlist.m3u8".
        The player resolves these relative to the S3 domain, but those paths
        have no signature → S3 returns 403 Forbidden.

    NEW approach (this):
        Return our backend's proxy URL: /api/v1/stream/{movieId}/master.m3u8
        The backend reads master.m3u8 from S3, rewrites relative paths
        to route through our API endpoints. Each quality playlist is also
        proxied, and .ts segment references get individual presigned URLs.

    We no longer need to cache presigned URLs here because:
    - The streaming URL is now a static backend path (doesn't expire)
    - Presigned URLs are generated on-the-fly in getSignedPlaylist() for each segment
     */
    public StreamingResponse getStreaming(String movieId, String playlistKey) {
        log.info("Getting streaming info for movie: {}", movieId);

        // Return our backend proxy URL instead of a presigned S3 URL.
        // This is the URL the frontend's HLS player (hls.js) should use as source.
        String streamUrl = "/api/v1/stream/" + movieId + "/master.m3u8";

        return new StreamingResponse(
                movieId,
                streamUrl,
                "1080p, 720p, 480p, 360p",
                presignedUrlExpiry
        );
    }


    /**
     * Read the master playlist from S3 and rewrite quality playlist references
     * to route through our backend instead of pointing to S3 directly.
     *
     * WHAT THIS DOES:
     *
     * The master.m3u8 on S3 looks like:
     *   #EXTM3U
     *   #EXT-X-STREAM-INF:BANDWIDTH=5000000,RESOLUTION=1920x1080
     *   1080p/playlist.m3u8           ← relative path (breaks with presigned URLs)
     *
     * We rewrite it to:
     *   #EXTM3U
     *   #EXT-X-STREAM-INF:BANDWIDTH=5000000,RESOLUTION=1920x1080
     *   /api/v1/stream/{movieId}/playlist?path=encoded/{movieId}/1080p/playlist.m3u8
     *                                     ↑ now routes through OUR backend
     *
     * When the player follows this URL, it hits our getSignedPlaylist() method,
     * which reads the quality playlist and replaces .ts segment references with
     * individual presigned S3 URLs. That way every segment gets its own valid signature.
     *
     * @param movieId the movie identifier
     * @param masterPlaylistKey the S3 key for master.m3u8 (e.g., "encoded/{movieId}/master.m3u8")
     * @return rewritten m3u8 content with backend-routed quality playlist URLs
     */
    public String getRewrittenMasterPlaylist(String movieId, String masterPlaylistKey) {
        log.info("Rewriting master playlist for movie: {}", movieId);

        // basePath = "encoded/{movieId}/" — we need this to build full S3 keys
        // for quality playlists that are referenced with relative paths
        String basePath = masterPlaylistKey.substring(0, masterPlaylistKey.lastIndexOf('/') + 1);

        // Read the raw master.m3u8 content from S3
        String m3u8Content = readFromS3(masterPlaylistKey);

        StringBuilder rewritten = new StringBuilder();
        for (String line : m3u8Content.split("\n")) {
            String trimmed = line.trim();

            // Keep empty lines and comment/metadata lines unchanged
            // Lines starting with # are HLS tags (e.g., #EXTM3U, #EXT-X-STREAM-INF)
            if (trimmed.isEmpty() || trimmed.startsWith("#")) {
                rewritten.append(line).append("\n");
                continue;
            }

            // Non-comment, non-empty lines are playlist references (e.g., "1080p/playlist.m3u8")
            // Build the full S3 key and rewrite to route through our backend
            String fullS3Key = basePath + trimmed;
            rewritten.append("/api/v1/stream/")
                    .append(movieId)
                    .append("/playlist?path=")
                    .append(fullS3Key)
                    .append("\n");
        }

        log.info("Master playlist rewritten with {} quality levels", 
                m3u8Content.lines().filter(l -> !l.trim().isEmpty() && !l.trim().startsWith("#")).count());
        return rewritten.toString();
    }


    /**
     * Read a quality-level playlist from S3 and replace each .ts segment reference
     * with a presigned S3 URL so the player can download segments directly from S3.
     *
     * WHY THIS WORKS:
     * Unlike the master playlist (which has relative paths to OTHER playlists),
     * quality playlists have relative paths to .ts video segments. We replace each
     * segment path with a PRESIGNED URL — an absolute URL with a cryptographic
     * signature that gives temporary access to a private S3 object.
     *
     * The quality playlist.m3u8 on S3:
     *   #EXTM3U
     *   #EXTINF:10.0,
     *   segment_000.ts          ← relative path
     *   #EXTINF:10.0,
     *   segment_001.ts          ← relative path
     *
     * After rewriting:
     *   #EXTM3U
     *   #EXTINF:10.0,
     *   https://bucket.s3.amazonaws.com/encoded/.../segment_000.ts?X-Amz-Signature=...
     *   #EXTINF:10.0,
     *   https://bucket.s3.amazonaws.com/encoded/.../segment_001.ts?X-Amz-Signature=...
     *
     * These presigned URLs are absolute, so the player fetches segments directly
     * from S3 — no need to proxy the heavy video data through our backend.
     */
    public String getSignedPlaylist(String movieId, String playlistPath) {

        //Get base path for this playlist
        // e.g., playlistPath = "encoded/abc-123/1080p/playlist.m3u8"
        //        basePath    = "encoded/abc-123/1080p/"
        String basePath = playlistPath.substring(0, playlistPath.lastIndexOf('/') + 1);

        //Read m3u8 content from S3
        String m3u8Content = readFromS3(playlistPath);

        //Rewrite each segment reference to a presigned S3 URL
        return rewriteM3u8SignedUrls(m3u8Content, basePath);
    }

    private String rewriteM3u8SignedUrls(String m3u8Content, String basePath) {

        StringBuilder rewritten = new StringBuilder();

        for (String line : m3u8Content.split("\n")) {
            String trimmed = line.trim();

            //Skip empty lines and comments/HLS tags
            if(trimmed.isEmpty() || trimmed.startsWith("#")) {
                rewritten.append(line).append("\n");
                continue;
            }

            //This is a segment reference (e.g., "segment_000.ts")
            //Build full S3 key and generate a presigned URL for it
            String fullKey = basePath + trimmed;
            String signedUrl = generatePresignedUrl(fullKey);

            rewritten.append(signedUrl).append("\n");
        }
        return rewritten.toString();
    }


    /**
     * Read file content from S3
     */
    private String readFromS3(String s3Key) {
        GetObjectRequest request = GetObjectRequest.builder()
                .bucket(bucketName)
                .key(s3Key)
                .build();

        ResponseInputStream<GetObjectResponse> responseInputStream =
                s3Client.getObject(request);

        return new BufferedReader(new InputStreamReader(responseInputStream))
                .lines()
                .collect(Collectors.joining("\n"));
    }

    /*
    Generate a presigned URL for an S3 object.
    
    WHAT IS A PRESIGNED URL?
    Your S3 bucket is private (good for security — nobody can download videos without permission).
    A presigned URL is a temporary "access pass" — it's a normal S3 URL with a cryptographic
    signature appended as query parameters. Anyone with this URL can download the object,
    but only until the URL expires (configured via presigned-url-expiry in application.yaml).
    
    Example:
    https://bucket.s3.amazonaws.com/encoded/movie/1080p/segment_000.ts
      ?X-Amz-Algorithm=AWS4-HMAC-SHA256
      &X-Amz-Credential=AKIA.../20260606/ap-southeast-2/s3/aws4_request
      &X-Amz-Date=20260606T120000Z
      &X-Amz-Expires=3600
      &X-Amz-Signature=abc123...
     */
    private String generatePresignedUrl(String key) {
        GetObjectRequest getObjectRequest = GetObjectRequest.builder()
                .bucket(bucketName)
                .key(key)
                .build();

        GetObjectPresignRequest presignRequest = GetObjectPresignRequest.builder()
                .signatureDuration(Duration.ofMinutes(presignedUrlExpiry))
                .getObjectRequest(getObjectRequest)
                .build();

        return s3Presigner.presignGetObject(presignRequest)
                .url()
                .toString();
    }


    /*
    Invalidate cached streaming URL.
    Called when video is re-encoded or updated.
     */
    public void invalidateCache(String movieId) {
        String cacheKey = "streaming:url:" + movieId;
        redisTemplate.delete(cacheKey);
        log.info("Streaming URL cache invalidated for movie: {}", movieId);
    }

}

