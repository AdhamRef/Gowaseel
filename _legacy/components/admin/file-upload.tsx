"use client"

import type React from "react"
import { useState, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Progress } from "@/components/ui/progress"
import { Upload, FileText, CheckCircle, AlertCircle, ExternalLink } from "lucide-react"

interface FileUploadProps {
  ticketId: string
  type: "sample" | "final"
  existingFileUrl?: string
  onUploadSuccess?: (fileUrl: string) => void
}

export function FileUpload({ ticketId, type, existingFileUrl, onUploadSuccess }: FileUploadProps) {
  const [file, setFile] = useState<File | null>(null)
  const [isUploading, setIsUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [message, setMessage] = useState("")
  const [messageType, setMessageType] = useState<"success" | "error" | "info">("info")
  const [uploadedFileUrl, setUploadedFileUrl] = useState<string | null>(existingFileUrl || null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleFileSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = event.target.files?.[0]
    if (!selectedFile) return

    setMessage("")
    setFile(selectedFile)

    // Basic file validation (just check if it's a CSV)
    if (!selectedFile.name.toLowerCase().endsWith('.csv')) {
      setMessage("الرجاء اختيار ملف CSV")
      setMessageType("error")
      setFile(null)
      return
    }

    // For sample files, we'll still check row count but without strict validation
    if (type === "sample") {
      try {
        const text = await selectedFile.text()
        const rowCount = text.split('\n').filter(line => line.trim() !== '').length
        
        // if (rowCount > 5) {
        //   setMessage("العينة يجب أن تحتوي على 5 صفوف كحد أقصى")
        //   setMessageType("error")
        //   setFile(null)
        //   return
        // }
        
        setMessage(`تم اختيار الملف بنجاح (${rowCount} صف)`)
        setMessageType("success")
      } catch (error) {
        setMessage("تم اختيار الملف بنجاح")
        setMessageType("success")
      }
    } else {
      setMessage("تم اختيار الملف بنجاح")
      setMessageType("success")
    }
  }

  const handleUpload = async () => {
    if (!file) return

    setIsUploading(true)
    setUploadProgress(0)
    setMessage("")

    try {
      const formData = new FormData()
      formData.append("file", file)
      formData.append("type", type)

      // Simulate progress
      const progressInterval = setInterval(() => {
        setUploadProgress((prev) => Math.min(prev + 10, 90))
      }, 200)

      const response = await fetch(`/api/admin/tickets/${ticketId}/upload`, {
        method: "POST",
        body: formData,
      })

      clearInterval(progressInterval)
      setUploadProgress(100)

      const result = await response.json()

      if (response.ok) {
        setMessage(`تم رفع ${type === "sample" ? "العينة" : "الملف النهائي"} بنجاح`)
        setMessageType("success")
        setUploadedFileUrl(result.url)
        setFile(null)
        if (fileInputRef.current) {
          fileInputRef.current.value = ""
        }
        onUploadSuccess?.(result.url)
      } else {
        setMessage(result.error || "حدث خطأ في رفع الملف")
        setMessageType("error")
      }
    } catch (error) {
      console.error("Upload error:", error)
      setMessage("حدث خطأ في الاتصال بالخادم")
      setMessageType("error")
    } finally {
      setIsUploading(false)
      setTimeout(() => setUploadProgress(0), 1000)
    }
  }

  const handleRemoveFile = () => {
    setFile(null)
    setMessage("")
    if (fileInputRef.current) {
      fileInputRef.current.value = ""
    }
  }

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor={`file-${type}`}>
          {type === "sample" ? "رفع العينة المجانية (CSV)" : "رفع الملف النهائي (CSV)"}
        </Label>
        
        {uploadedFileUrl && (
          <Alert>
            <FileText className="h-4 w-4" />
            <AlertDescription className="flex items-center justify-between">
              <span>تم رفع الملف مسبقاً</span>
              <Button variant="outline" size="sm" asChild>
                <a href={uploadedFileUrl} target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="ml-1 h-3 w-3" />
                  عرض الملف
                </a>
              </Button>
            </AlertDescription>
          </Alert>
        )}

        <Input
          id={`file-${type}`}
          ref={fileInputRef}
          type="file"
          accept=".csv"
          onChange={handleFileSelect}
          disabled={isUploading}
        />
        <p className="text-xs text-muted-foreground">
          {type === "sample"
            ? "يجب أن تحتوي العينة على 5 صفوف كحد أقصى"
            : "يمكن رفع أي ملف CSV"}
        </p>
      </div>

      {message && (
<div className={`flex items-center gap-2 p-4 rounded-md border ${
  messageType === "error" 
    ? "bg-destructive/15 text-destructive border-destructive/30" 
    : "bg-background border-border"
}`}>
  {messageType === "success" && <CheckCircle className="h-4 w-4" />}
  {messageType === "error" && <AlertCircle className="h-4 w-4" />}
  {messageType === "info" && <FileText className="h-4 w-4" />}
  <span className="text-sm">{message}</span>
</div>
      )}

      {file && (
        <div className="p-3 bg-muted rounded-lg">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4" />
              <span className="text-sm font-medium">{file.name}</span>
              <span className="text-xs text-muted-foreground">
                ({(file.size / 1024).toFixed(1)} KB)
              </span>
            </div>
            <Button variant="ghost" size="sm" onClick={handleRemoveFile}>
              ×
            </Button>
          </div>
        </div>
      )}

      {isUploading && (
        <div className="space-y-2">
          <div className="flex items-center justify-between text-sm">
            <span>جاري الرفع...</span>
            <span>{uploadProgress}%</span>
          </div>
          <Progress value={uploadProgress} className="w-full" />
        </div>
      )}

      <Button 
        onClick={handleUpload} 
        disabled={!file || isUploading} 
        className="w-full"
      >
        <Upload className="ml-2 h-4 w-4" />
        {isUploading 
          ? "جاري الرفع..." 
          : `${uploadedFileUrl ? "استبدال" : "رفع"} ${type === "sample" ? "العينة" : "الملف النهائي"}`
        }
      </Button>
    </div>
  )
}