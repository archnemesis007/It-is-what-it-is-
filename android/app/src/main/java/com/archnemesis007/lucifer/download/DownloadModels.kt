package com.archnemesis007.lucifer.download

enum class DownloadStatus { QUEUED, RUNNING, DONE, FAILED, CANCELLED }

data class DownloadItem(
    val id: String,
    val title: String,
    val url: String,
    val formatId: String = "",
    val ext: String = "",
    val kind: String = "file", // video | audio | image | file
    val direct: Boolean = false,
    val status: DownloadStatus = DownloadStatus.QUEUED,
    val progress: Float = 0f, // 0..1, or -1f when total size is unknown
    val downloadedBytes: Long = 0,
    val totalBytes: Long = -1,
    val error: String? = null,
    val savedUri: String? = null,
)

class DownloadCancelledException : Exception("cancelled")
