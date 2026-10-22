export class CloudflareR2 {
  constructor() {
    this.accountId = process.env.CLOUDFLARE_ACCOUNT_ID
    this.accessKeyId = process.env.CLOUDFLARE_ACCESS_KEY_ID
    this.secretAccessKey = process.env.CLOUDFLARE_SECRET_ACCESS_KEY
    this.bucketName = process.env.CLOUDFLARE_BUCKET_NAME || "verified-leads-files"
    this.endpoint = `https://${this.accountId}.r2.cloudflarestorage.com`
  }

  async uploadFile(file, fileName) {
    try {
      const formData = new FormData()
      formData.append("file", file)
      formData.append("fileName", fileName)

      const response = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      })

      if (!response.ok) {
        throw new Error("Upload failed")
      }

      const result = await response.json()
      return result.url
    } catch (error) {
      console.error("Upload error:", error)
      throw error
    }
  }

  generateSignedUrl(fileName) {
    // This would typically generate a signed URL for direct upload
    // For now, we'll use the API route
    return `/api/upload?fileName=${encodeURIComponent(fileName)}`
  }
}

export const cloudflareR2 = new CloudflareR2()
