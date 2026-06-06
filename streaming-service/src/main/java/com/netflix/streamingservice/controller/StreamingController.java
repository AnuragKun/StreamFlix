package com.netflix.streamingservice.controller;

import com.netflix.streamingservice.dto.StreamingResponse;
import com.netflix.streamingservice.service.StreamingService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/stream")
@Slf4j
@RequiredArgsConstructor
public class StreamingController {

    private final StreamingService streamingService;
    private final RedisTemplate<String,String> redisTemplate;

    private static final String MASTER_PLAYLIST_KEY_PREFIX = "streaming:playlist:";

    /*
    Get streaming info for a movie.
    Returns the backend proxy URL that the frontend should use with hls.js.

    GET /api/v1/stream/{movieId}
    
    Response:
    {
      "movieId": "abc-123",
      "streamingURL": "/api/v1/stream/abc-123/master.m3u8",   ← use this as hls.js source
      "quality": "1080p, 720p, 480p, 360p",
      "expiredInMinutes": 60
    }
     */
    @GetMapping("/{movieId}")
    public ResponseEntity<StreamingResponse> getStreamingURL(@PathVariable("movieId") String movieId) {
        log.info("Getting streaming URL for movieId={}", movieId);

        // Get master playlist key from Redis
        // This key was stored by VideoEncodedEventConsumer when encoding completed
        String playlistKey = redisTemplate
                .opsForValue()
                .get(MASTER_PLAYLIST_KEY_PREFIX + movieId);
        if (playlistKey == null) {
            return ResponseEntity.notFound().build();
        }
        StreamingResponse response = streamingService.getStreaming(movieId, playlistKey);
        return ResponseEntity.ok(response);
    }


    /**
     * Serve the rewritten master HLS playlist.
     * THIS is the URL that hls.js should use as its source.
     *
     * GET /api/v1/stream/{movieId}/master.m3u8
     *
     * WHY THIS ENDPOINT EXISTS:
     * An HLS video player needs a master.m3u8 as its entry point.
     * We can't just give it a presigned S3 URL because the master playlist
     * contains RELATIVE paths to quality playlists (like "1080p/playlist.m3u8").
     * The player would try to resolve those relative to the S3 domain,
     * but without a valid signature, S3 returns 403 Forbidden.
     *
     * Instead, this endpoint reads the master.m3u8 from S3 and rewrites
     * all quality playlist references to route through our /playlist endpoint.
     * That endpoint then handles signing each .ts segment individually.
     *
     * FLOW:
     *   1. hls.js requests → GET /api/v1/stream/{movieId}/master.m3u8
     *   2. We read master.m3u8 from S3, rewrite quality paths → return m3u8
     *   3. hls.js reads response, requests → GET /api/v1/stream/{movieId}/playlist?path=...
     *   4. We read quality playlist from S3, sign each .ts segment → return m3u8
     *   5. hls.js fetches .ts segments directly from S3 using presigned URLs ✅
     */
    @GetMapping("/{movieId}/master.m3u8")
    public ResponseEntity<String> getMasterPlaylist(@PathVariable String movieId) {
        log.info("Serving master playlist for movieId={}", movieId);

        // Look up the S3 key for this movie's master playlist from Redis
        String playlistKey = redisTemplate
                .opsForValue()
                .get(MASTER_PLAYLIST_KEY_PREFIX + movieId);
        if (playlistKey == null) {
            log.warn("No playlist key found in Redis for movieId={}", movieId);
            return ResponseEntity.notFound().build();
        }

        // Read from S3, rewrite quality playlist paths to route through our backend
        String rewrittenPlaylist = streamingService.getRewrittenMasterPlaylist(movieId, playlistKey);
        return ResponseEntity.ok()
                .header("Content-Type", "application/x-mpegURL")
                .body(rewrittenPlaylist);
    }


    /**
     * Serve a signed quality-level playlist.
     * Called by the HLS player for each quality level (1080p, 720p, etc.)
     *
     * GET /api/v1/stream/{movieId}/playlist?path=encoded/{movieId}/1080p/playlist.m3u8
     *
     * This reads the quality playlist from S3 and replaces each .ts segment
     * reference with a presigned S3 URL, so the player can download segments
     * directly from S3 with valid signatures.
     *
     * @param movieId - the movie identifier
     * @param path    - full S3 key of the quality playlist (passed by master.m3u8 rewriting)
     */
    @GetMapping("/{movieId}/playlist")
    public ResponseEntity<String> getSignedPlaylist(
            @PathVariable String movieId,
            @RequestParam String path) {
        log.info("Serving signed quality playlist for movieId={} path={}", movieId, path);
        String signedPlaylist = streamingService.getSignedPlaylist(movieId, path);
        return ResponseEntity.ok()
                .header("Content-Type", "application/x-mpegURL")
                .body(signedPlaylist);
    }
}

