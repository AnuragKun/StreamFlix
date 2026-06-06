package com.netflix.videoservice.event;


//event published to kafka when a video is uploaded to s3
//encoding service consume this to start FFmpeg processing
//TOPIC: video uploaded

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class VideoUploadedEvent {
    private String movieId;
    private String videoKey;
    private String bucketName;
    private String originalFilename;
    private Long fileSizeBytes;
}
