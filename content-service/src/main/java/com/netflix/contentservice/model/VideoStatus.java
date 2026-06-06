package com.netflix.contentservice.model;


//Tracks the video processing lifecycle

//FLOW:
//PENDING -> UPLOADED -> ENCODING -> ENCODED -> READY
//                                -> FAILED
public enum VideoStatus {
    PENDING, // movie added but not uploaded yet
    UPLOADED, // raw video uploaded to s3
    ENCODING, // ffmpeg is encoding the video
    ENCODED, // encoding completed
    READY, // HLS playlist ready - can be streamed
    FAILED // encoding failed
}
