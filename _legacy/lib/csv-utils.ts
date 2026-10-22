export interface CSVRow {
  companyName: string
  contactName: string
  phone: string
  email: string
  jobTitle: string
  website?: string
  address?: string
  city: string
  region?: string
  country?: string
  notes?: string
  source?: string
}

export function validateCSVHeaders(headers: string[]): boolean {
  const requiredHeaders = ["companyName", "contactName", "phone", "email", "jobTitle", "city"]
  return requiredHeaders.every((header) => headers.includes(header))
}

export function parseCSVRow(row: string[], headers: string[]): CSVRow | null {
  try {
    const data: any = {}
    headers.forEach((header, index) => {
      data[header] = row[index]?.trim() || ""
    })

    // Validate required fields
    if (!data.companyName || !data.contactName || !data.phone || !data.email) {
      return null
    }

    // Validate phone format (basic validation)
    const phoneRegex = /^[+]?[0-9\s\-()]{10,}$/
    if (!phoneRegex.test(data.phone)) {
      return null
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!emailRegex.test(data.email)) {
      return null
    }

    return data as CSVRow
  } catch (error) {
    return null
  }
}

export function generateCSV(data: CSVRow[]): string {
  if (data.length === 0) return ""

  const headers = [
    "companyName",
    "contactName",
    "phone",
    "email",
    "jobTitle",
    "website",
    "address",
    "city",
    "region",
    "country",
    "notes",
    "source",
  ]

  const csvContent = [
    headers.join(","),
    ...data.map((row) =>
      headers
        .map((header) => {
          const value = row[header as keyof CSVRow] || ""
          // Escape commas and quotes in CSV
          return `"${value.toString().replace(/"/g, '""')}"`
        })
        .join(","),
    ),
  ].join("\n")

  return csvContent
}

// Server-side version for API routes
export function validateCSVBuffer(buffer: Buffer): { isValid: boolean; error?: string; rowCount?: number } {
  try {
    const text = buffer.toString('utf-8')
    const lines = text.split("\n").filter((line) => line.trim())

    if (lines.length < 2) {
      return { isValid: false, error: "الملف يجب أن يحتوي على بيانات" }
    }

    const headers = lines[0].split(",").map((h) => h.trim().replace(/"/g, ""))
    if (!validateCSVHeaders(headers)) {
      return {
        isValid: false,
        error: "الملف يجب أن يحتوي على الأعمدة المطلوبة: companyName, contactName, phone, email, jobTitle, city",
      }
    }

    return { isValid: true, rowCount: lines.length - 1 }
  } catch (error) {
    return { isValid: false, error: "خطأ في قراءة الملف" }
  }
}

// Client-side version (for browser use only)
export function validateCSVFile(file: File): Promise<{ isValid: boolean; error?: string; rowCount?: number }> {
  // Only use this in browser environment
  if (typeof window === 'undefined') {
    return Promise.resolve({ isValid: false, error: "This function is only available in browser environment" })
  }

  return new Promise((resolve) => {
    if (!file.name.endsWith(".csv")) {
      resolve({ isValid: false, error: "يجب أن يكون الملف من نوع CSV" })
      return
    }

    if (file.size > 5 * 1024 * 1024) {
      // 5MB limit
      resolve({ isValid: false, error: "حجم الملف يجب أن يكون أقل من 5 ميجابايت" })
      return
    }

    const reader = new FileReader()
    reader.onload = (e) => {
      try {
        const text = e.target?.result as string
        const lines = text.split("\n").filter((line) => line.trim())

        if (lines.length < 2) {
          resolve({ isValid: false, error: "الملف يجب أن يحتوي على بيانات" })
          return
        }

        const headers = lines[0].split(",").map((h) => h.trim().replace(/"/g, ""))
        if (!validateCSVHeaders(headers)) {
          resolve({
            isValid: false,
            error: "الملف يجب أن يحتوي على الأعمدة المطلوبة: companyName, contactName, phone, email, jobTitle, city",
          })
          return
        }

        resolve({ isValid: true, rowCount: lines.length - 1 })
      } catch (error) {
        resolve({ isValid: false, error: "خطأ في قراءة الملف" })
      }
    }

    reader.onerror = () => {
      resolve({ isValid: false, error: "خطأ في قراءة الملف" })
    }

    reader.readAsText(file)
  })
}