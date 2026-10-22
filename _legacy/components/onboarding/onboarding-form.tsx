"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Sparkles,
  Shield,
  CheckCircle,
  Zap,
  ChevronRight,
  ChevronLeft,
  AlertCircle,
  Plus,
  X,
  ChevronDown,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { useSession } from "next-auth/react";

const countryCodes = [
  { code: "+20", country: "Egypt", flag: "🇪🇬", name: "مصر" },
  { code: "+966", country: "Saudi Arabia", flag: "🇸🇦", name: "السعودية" },
  { code: "+971", country: "UAE", flag: "🇦🇪", name: "الإمارات" },
  { code: "+965", country: "Kuwait", flag: "🇰🇼", name: "الكويت" },
  { code: "+973", country: "Bahrain", flag: "🇧🇭", name: "البحرين" },
  { code: "+974", country: "Qatar", flag: "🇶🇦", name: "قطر" },
  { code: "+968", country: "Oman", flag: "🇴🇲", name: "عُمان" },
  { code: "+962", country: "Jordan", flag: "🇯🇴", name: "الأردن" },
  { code: "+961", country: "Lebanon", flag: "🇱🇧", name: "لبنان" },
  { code: "+963", country: "Syria", flag: "🇸🇾", name: "سوريا" },
  { code: "+964", country: "Iraq", flag: "🇮🇶", name: "العراق" },
  { code: "+212", country: "Morocco", flag: "🇲🇦", name: "المغرب" },
  { code: "+213", country: "Algeria", flag: "🇩🇿", name: "الجزائر" },
  { code: "+216", country: "Tunisia", flag: "🇹🇳", name: "تونس" },
  { code: "+218", country: "Libya", flag: "🇱🇾", name: "ليبيا" },
  { code: "+249", country: "Sudan", flag: "🇸🇩", name: "السودان" },
  { code: "+1", country: "USA", flag: "🇺🇸", name: "الولايات المتحدة" },
  { code: "+44", country: "UK", flag: "🇬🇧", name: "المملكة المتحدة" },
];
// enums matching Prisma
const budgetRanges = [
{ value: "LESS_THAN_1000", label: "أقل من 1000 جنيه" },
{ value: "FROM_1000_TO_5000", label: "1000 إلى 5000 جنيه" },
{ value: "FROM_5000_TO_20000", label: "5000 إلى 20,000 جنيه" },
{ value: "FROM_20000_TO_50000", label: "20,000 إلى 50,000 جنيه" },
{ value: "FROM_50000_TO_100000", label: "50,000 إلى 100,000 جنيه" },
{ value: "MORE_THAN_100000", label: "أكتر من 100,000 جنيه" },

];

const leadGoals = [
  { value: "FAST_SALES", label: "زيادة المبيعات الفورية" },
  { value: "GENERATE_LEADS", label: "تجميع عملاء محتملين" },
  { value: "BRAND_AWARENESS", label: "زيادة الوعي بالعلامة التجارية" },
];

const challenges = [
  { value: "LOW_INTEREST", label: "العملاء مش مهتمين" },
  { value: "NO_TIME_OR_TOOLS", label: "معنديش وقت أو أدوات أو فريق" },
  { value: "WEAK_ADS_RESULTS", label: "بجرب إعلانات بس النتائج ضعيفة" },
  { value: "NO_LEADS_SOURCE", label: "معنديش مصدر leads ثابت" },
];

const steps = [
  { number: 1, title: "المعلومات الشخصية" },
  { number: 2, title: "بيانات النشاط" },
  { number: 3, title: "العملاء المستهدفين" },
  { number: 4, title: "الميزانية والأهداف" },
];

const tipsByStep = [
  "نصيحة: تأكد من صحة المعلومات الشخصية، فهذا يساعدنا في التواصل معك بشكل أفضل.",
  "نصيحة: كن دقيقًا في وصف نشاطك التجاري، فهذا يساعدنا على توفير عملاء أكثر توافقًا مع احتياجاتك.",
  "نصيحة: تحديد العملاء المستهدفين بدقة يزيد من فرص تحويلهم إلى عملاء حقيقيين.",
  "نصيحة: الميزانية المناسبة والأهداف الواضحة تساعدنا في تصميم استراتيجية فعالة تناسب احتياجاتك.",
];

// Validation error interface
interface ValidationErrors {
  firstName?: string;
  lastName?: string;
  company?: string;
  position?: string;
  phone?: string;
  industry?: string;
  targetCustomers?: string;
  coreProducts?: string;
  monthlyBudgetRange?: string;
  leadGoal?: string;
  mainChallenge?: string;
  customPosition?: string; // Make customPosition optional
}

// Props interface
interface OnboardingFormProps {
  userId: string;
  userName: string; // Add user name prop
}

export function OnboardingForm({ userId, userName }: OnboardingFormProps) {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const { update } = useSession();

  // Split the user name into first and last name
  const nameParts = userName?.split(" ") || ["", ""];
  const defaultFirstName = nameParts[0] || "";
  const defaultLastName = nameParts.slice(1).join(" ") || "";
  const [formData, setFormData] = useState({
    // Personal info
    firstName: defaultFirstName,
    lastName: defaultLastName,
    company: "",
    position: "",
    customPosition: undefined,
    phone: "",
    countryCode: "+20", // Default to Egypt

    // Business info (existing fields)
    industry: "",
    targetCustomers: [] as string[],
    coreProducts: [] as string[],
    monthlyBudgetRange: "",
    leadGoal: "",
    mainChallenge: "",
  });
  const [isCountryDropdownOpen, setIsCountryDropdownOpen] = useState(false);
  const [errors, setErrors] = useState<ValidationErrors>({});
  const [productInput, setProductInput] = useState(""); // For the new product input

  const totalSteps = steps.length;

  // Add a new product
  const addProduct = () => {
    if (productInput.trim()) {
      const newProducts = [...formData.coreProducts, productInput.trim()];
      handleChange("coreProducts", newProducts);
      setProductInput("");

      // Clear error if any
      if (errors.coreProducts) {
        setErrors((prev) => ({ ...prev, coreProducts: undefined }));
      }
    }
  };

  // Remove a product
  const removeProduct = (index: number) => {
    const newProducts = formData.coreProducts.filter((_, i) => i !== index);
    handleChange("coreProducts", newProducts);
  };

  // Handle Enter key in product input
  const handleProductKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      addProduct();
    }
  };

  // Validation functions
  const validateStep = (step: number): boolean => {
    const newErrors: ValidationErrors = {};

    switch (step) {
      case 1: // Personal info step
        if (!formData.firstName.trim()) {
          newErrors.firstName = "الاسم الأول مطلوب";
        }
        if (!formData.lastName.trim()) {
          newErrors.lastName = "اسم العائلة مطلوب";
        }
        if (!formData.company.trim()) {
          newErrors.company = "اسم الشركة مطلوب";
        }
        if (!formData.position.trim()) {
          newErrors.position = "المسمى الوظيفي مطلوب";
        }

        if (
          formData.position === "أخرى" &&
          !String(formData.customPosition ?? "").trim()
        ) {
          newErrors.customPosition = "برجاء كتابة المسمى الوظيفي";
        }

        if (!formData.phone.trim()) {
          newErrors.phone = "رقم الهاتف مطلوب";
        }
        break;

      case 2: // Business info step
        if (!formData.industry.trim()) {
          newErrors.industry = "المجال / الصناعة مطلوب";
        }
        if (formData.coreProducts.length === 0) {
          newErrors.coreProducts = "يجب إدخال منتج أو خدمة واحدة على الأقل";
        }
        break;

      case 3:
        if (formData.targetCustomers.length === 0) {
          newErrors.targetCustomers =
            "يجب اختيار نوع واحد على الأقل من العملاء المستهدفين";
        }
        break;

      case 4: // Combined step: Budget, Goals, and Challenges
        if (!formData.monthlyBudgetRange) {
          newErrors.monthlyBudgetRange = "يجب اختيار نطاق الميزانية";
        }
        if (!formData.leadGoal) {
          newErrors.leadGoal = "يجب اختيار الهدف من الليدز";
        }
        if (!formData.mainChallenge) {
          newErrors.mainChallenge = "يجب اختيار التحدي الأكبر";
        }
        break;
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleNext = () => {
    if (validateStep(step)) {
      setStep((s) => s + 1);
    }
  };

  const handleBack = () => setStep((s) => s - 1);

  const handleChange = (field: string, value: any) => {
    setFormData((prev) => ({ ...prev, [field]: value }));

    // Clear error when field is updated
    if (errors[field as keyof ValidationErrors]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  const handlePhoneChange = (
    e: React.ChangeEvent<HTMLInputElement>,
    field: string
  ) => {
    const value = e.target.value.replace(/\D/g, ""); // Remove non-digits
    if (value.length <= 14) {
      handleChange(field, value);
    }
  };

  const handleSubmit = async () => {
    try {
      const finalPosition =
        formData.position === "أخرى"
          ? formData.customPosition
          : formData.position;

      const payload = {
        ...formData,
        position: finalPosition,
      };

      delete payload.customPosition;

      const res = await fetch(`/api/onboarding/${userId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        console.error("Server error:", await res.text());
        alert("حصل خطأ ❌");
        return;
      }

      // ✅ Force refresh the session to update the JWT token
      await update();

      // Small delay to ensure token is updated
      await new Promise((resolve) => setTimeout(resolve, 1000));

      // Now redirect to dashboard
      window.location.href = "/dashboard";
    } catch (e) {
      console.error(e);
      alert("حصل خطأ ❌");
    }
  };

  return (
    <div className="min-h-screen">
      <div className="max-w-3xl mx-auto overflow-hidden">
        {/* Progress Bar */}
        <div className="px-8 py-8 bg-white">
          <div className="flex justify-between items-center mb-4">
            {steps.map((s, index) => (
              <div key={s.number} className="flex flex-col items-center">
                <div
                  className={`flex items-center justify-center w-10 h-10 rounded-full border-2 ${
                    step >= s.number
                      ? "bg-[#0D1164] border-[#0D1164] text-white"
                      : "border-gray-300"
                  }`}
                >
                  {s.number}
                </div>
                <span
                  className={`text-xs mt-1 ${
                    step === s.number
                      ? "font-bold text-[#0D1164]"
                      : "text-gray-500"
                  }`}
                >
                  {s.title}
                </span>
              </div>
            ))}
          </div>

          <div className="w-full bg-gray-200 rounded-full h-2.5 mb-6">
            <div
              className="bg-gradient-to-r from-[#EA2264] to-[#F78D60] h-2.5 rounded-full transition-all duration-500"
              style={{ width: `${(step / totalSteps) * 100}%` }}
            ></div>
          </div>
        </div>

        {/* Form Content */}
        <div className="px-8 pb-8">
          <div className="space-y-6">
            {/* Step 1: Personal Information */}
            {step === 1 && (
              <div className="space-y-6">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      الاسم الأول
                    </label>
                    <Input
                      value={formData.firstName}
                      onChange={(e) =>
                        handleChange("firstName", e.target.value)
                      }
                      className="h-10 text-lg"
                      aria-invalid={!!errors.firstName}
                    />
                    {errors.firstName && (
                      <p className="text-red-500 text-sm mt-1 flex items-center gap-1">
                        <AlertCircle className="h-4 w-4" />
                        {errors.firstName}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      اسم العائلة
                    </label>
                    <Input
                      value={formData.lastName}
                      onChange={(e) => handleChange("lastName", e.target.value)}
                      className="h-10 text-lg"
                      aria-invalid={!!errors.lastName}
                    />
                    {errors.lastName && (
                      <p className="text-red-500 text-sm mt-1 flex items-center gap-1">
                        <AlertCircle className="h-4 w-4" />
                        {errors.lastName}
                      </p>
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    اسم مشروعك / شركتك
                  </label>
                  <Input
                    placeholder="أدخل اسم الشركة أو المؤسسة"
                    value={formData.company}
                    onChange={(e) => handleChange("company", e.target.value)}
                    className="h-10 text-lg"
                    aria-invalid={!!errors.company}
                  />
                  {errors.company && (
                    <p className="text-red-500 text-sm mt-1 flex items-center gap-1">
                      <AlertCircle className="h-4 w-4" />
                      {errors.company}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    المسمى الوظيفي
                  </label>

                  <Select
                    onValueChange={(v) => {
                      handleChange("position", v);
                      if (v !== "أخرى") {
                        // لو مش "أخرى" نمسح أي قيمة مكتوبة قبل كدا
                        handleChange("customPosition", "");
                      }
                    }}
                    value={formData.position}
                  >
                    <SelectTrigger
                      className="!h-10 w-full"
                      aria-invalid={!!errors.position}
                    >
                      <SelectValue placeholder="اختر المسمى الوظيفي" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="CEO">CEO</SelectItem>
                      <SelectItem value="صاحب نشاط">صاحب نشاط</SelectItem>
                      <SelectItem value="مدير تسويق">مدير تسويق</SelectItem>
                      <SelectItem value="مدير مبيعات">مدير مبيعات</SelectItem>
                      <SelectItem value="أخرى">أخرى</SelectItem>
                    </SelectContent>
                  </Select>

                  {/* لو اختار "أخرى" يظهر input */}
                  {formData.position === "أخرى" && (
                    <div className="mt-3">
                      <Input
                        placeholder="اكتب المسمى الوظيفي"
                        value={formData.customPosition || ""}
                        onChange={(e) =>
                          handleChange("customPosition", e.target.value)
                        }
                        className="h-10 text-lg"
                        aria-invalid={!!errors.customPosition}
                      />
                      {errors.customPosition && (
                        <p className="text-red-500 text-sm mt-1 flex items-center gap-1">
                          <AlertCircle className="h-4 w-4" />
                          {errors.customPosition}
                        </p>
                      )}
                    </div>
                  )}

                  {errors.position && (
                    <p className="text-red-500 text-sm mt-1 flex items-center gap-1">
                      <AlertCircle className="h-4 w-4" />
                      {errors.position}
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="block text-sm font-medium text-[#0D1164]">
                      رقم الهاتف (واتساب)
                    </label>
                    <span className="text-xs text-[#EA2264] font-medium">
                      مطلوب للتواصل
                    </span>
                  </div>

                  <div className="relative">
                    <Input
                      placeholder="01234567890"
                      value={formData.phone}
                      onChange={(e) => handlePhoneChange(e, "phone")}
                      className="h-12 text-lg border-2 border-[#0D1164]/20 focus:border-[#25D366] focus:ring-2 focus:ring-[#25D366]/20 pr-12"
                      maxLength={14}
                      aria-invalid={!!errors.phone}
                      aria-describedby="phone-help"
                    />

                    {/* WhatsApp Icon */}
                    <div className="absolute right-3 top-1/2 transform -translate-y-1/2">
                      <svg
                        className="h-6 w-6 text-[#25D366]"
                        viewBox="0 0 24 24"
                        fill="currentColor"
                      >
                        <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893A11.821 11.821 0 0020.465 3.49" />
                      </svg>
                    </div>
                  </div>

                  {errors.phone && (
                    <div className="p-2 bg-[#EA2264]/10 border border-[#EA2264]/20 rounded-lg">
                      <p className="text-[#EA2264] text-sm flex items-center gap-2">
                        <svg
                          className="h-4 w-4"
                          viewBox="0 0 24 24"
                          fill="currentColor"
                        >
                          <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z" />
                        </svg>
                        {errors.phone}
                      </p>
                    </div>
                  )}

                  {/* Help text */}
                  <div
                    id="phone-help"
                    className="p-3 bg-gradient-to-r from-[#25D366]/5 to-[#25D366]/10 rounded-lg border border-[#25D366]/20"
                  >
                    <div className="flex items-start gap-2">
                      <div className="p-1 bg-[#25D366]/10 rounded">
                        <svg
                          className="h-4 w-4 text-[#25D366]"
                          viewBox="0 0 24 24"
                          fill="currentColor"
                        >
                          <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z" />
                        </svg>
                      </div>
                      <div>
                        <p className="text-sm text-[#0D1164] font-medium">
                          يجب أن يكون الرقم نشط على واتساب
                        </p>
                        <p className="text-xs text-[#640D5F]">
                          هذا الرقم سيستخدم للتواصل معك وإرسال العينات والليدز
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Step 2: Business Information (original step 1) */}
            {step === 2 && (
              <div className="space-y-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    المجال / الصناعة
                  </label>
                  <Input
                    placeholder="(مثال: عقارات، تعليم...)"
                    value={formData.industry}
                    onChange={(e) => handleChange("industry", e.target.value)}
                    className="h-10 text-lg"
                    aria-invalid={!!errors.industry}
                  />
                  {errors.industry && (
                    <p className="text-red-500 text-sm mt-1 flex items-center gap-1">
                      <AlertCircle className="h-4 w-4" />
                      {errors.industry}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    المنتجات / الخدمات الأساسية
                  </label>

                  {/* Product Input with Add Button */}
                  <div className="flex gap-2 mb-3">
                    <Input
                      placeholder="أدخل منتج أو خدمة"
                      value={productInput}
                      onChange={(e) => setProductInput(e.target.value)}
                      onKeyPress={handleProductKeyPress}
                      className="h-10 text-lg flex-1"
                    />
                    <Button
                      onClick={addProduct}
                      className="h-10 px-4 bg-gradient-to-r from-[#0D1164] to-[#640D5F] hover:from-[#EA2264] hover:to-[#F78D60] transition-colors"
                      type="button"
                    >
                      <Plus className="h-6 w-6" /> اضف
                    </Button>
                  </div>

                  {/* Products List */}
                  {formData.coreProducts.length > 0 && (
                    <div className="space-y-2 mb-3">
                      {formData.coreProducts.map((product, index) => (
                        <div
                          key={index}
                          className="flex items-center justify-between bg-gray-50 p-3 rounded-lg border"
                        >
                          <span className="text-gray-700">{product}</span>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => removeProduct(index)}
                            className="h-8 w-8 p-0 text-red-500 hover:text-red-700 hover:bg-red-50"
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}

                  <p className="text-sm text-gray-500">
                    اكتب منتجك أو خدمتك ثم اضفها باستخدام زر الإضافة أو مفتاح
                    Enter
                  </p>

                  {errors.coreProducts && (
                    <p className="text-red-500 text-sm mt-1 flex items-center gap-1">
                      <AlertCircle className="h-4 w-4" />
                      {errors.coreProducts}
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* Step 3: Target Customers (original step 2) */}
            {step === 3 && (
              <div className="space-y-6">
                <p className="text-gray-600 font-medium">
                  من هم الفئة المستهدفة؟ (يمكن اختيار أكثر من خيار)
                </p>
                <div
                  className="space-y-3"
                  aria-invalid={!!errors.targetCustomers}
                >
                  {[
                    {
                      label: "شركات",
                      description:
                        "ابنِ شبكة من الشركات المحتاجة لمنتجاتك أو خدماتك.",
                      isNew: false,
                    },
                    {
                      label: "موظفين",
                      description:
                        "نساعدك تبني فريقك من خلال ليدز لموظفين بمهارات عالية (Outsourcing HR).",
                      isNew: true, // 👈 علامة انه خدمة جديدة
                    },
                  ].map((c) => (
                    <div
                      key={c.label}
                      className="flex flex-col gap-2 p-4 border rounded-lg hover:bg-gray-50 transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <Checkbox
                          id={`customer-${c.label}`}
                          checked={formData.targetCustomers.includes(c.label)}
                          onCheckedChange={(checked) => {
                            if (checked) {
                              handleChange("targetCustomers", [
                                ...formData.targetCustomers,
                                c.label,
                              ]);
                            } else {
                              handleChange(
                                "targetCustomers",
                                formData.targetCustomers.filter(
                                  (v) => v !== c.label
                                )
                              );
                            }
                          }}
                          className="h-5 w-5"
                        />
                        <label
                          htmlFor={`customer-${c.label}`}
                          className="flex-1 text-lg cursor-pointer font-medium flex items-center justify-between gap-2"
                        >
                          {c.label}
                          {c.isNew && (
                            <span className="text-[13px] px-2 py-1 rounded-full bg-gradient-to-l from-[#640D5F] to-[#EA2264] text-white shadow-md">
                              ✨ خدمة جديدة
                            </span>
                          )}
                        </label>
                      </div>
                      {c.description && (
                        <p className="text-sm text-gray-500 pl-8">
                          {c.description}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
                {errors.targetCustomers && (
                  <p className="text-red-500 text-sm mt-1 flex items-center gap-1">
                    <AlertCircle className="h-4 w-4" />
                    {errors.targetCustomers}
                  </p>
                )}
              </div>
            )}

            {/* Step 4: Combined Budget, Goals, and Challenges */}
            {step === 4 && (
              <div className="space-y-8">
                {/* Budget Section */}
                <div className="space-y-4">
                  <div className="flex items-center gap-2">
                    <h3 className="text-base text-gray-700">ما هي الميزانية الشهرية المتوقعة للاستثمار في جلب العملاء؟</h3>
                  </div>
                  <Select
                    onValueChange={(v) => handleChange("monthlyBudgetRange", v)}
                    value={formData.monthlyBudgetRange}
                  >
                    <SelectTrigger
                      className="!h-10 w-full"
                      aria-invalid={!!errors.monthlyBudgetRange}
                    >
                      <SelectValue placeholder="اختر ميزانية" />
                    </SelectTrigger>
                    <SelectContent>
                      {budgetRanges.map((b) => (
                        <SelectItem
                          key={b.value}
                          value={b.value}
                          className="text-lg py-3"
                        >
                          {b.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {errors.monthlyBudgetRange && (
                    <p className="text-red-500 text-sm mt-1 flex items-center gap-1">
                      <AlertCircle className="h-4 w-4" />
                      {errors.monthlyBudgetRange}
                    </p>
                  )}
                </div>

                {/* Goals Section */}
                <div className="space-y-4">
                  <div className="flex items-center gap-2">
                    <h3 className="text-base text-gray-700">ما هو هدفك الأساسي من الحصول على العملاء المحققين؟</h3>
                  </div>
                  <Select
                    onValueChange={(v) => handleChange("leadGoal", v)}
                    value={formData.leadGoal}
                  >
                    <SelectTrigger
                      className="!h-10 w-full"
                      aria-invalid={!!errors.leadGoal}
                    >
                      <SelectValue placeholder="اختر الهدف" />
                    </SelectTrigger>
                    <SelectContent>
                      {leadGoals.map((g) => (
                        <SelectItem
                          key={g.value}
                          value={g.value}
                          className="text-lg py-3"
                        >
                          {g.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {errors.leadGoal && (
                    <p className="text-red-500 text-sm mt-1 flex items-center gap-1">
                      <AlertCircle className="h-4 w-4" />
                      {errors.leadGoal}
                    </p>
                  )}
                </div>

                {/* Challenges Section */}
                <div className="space-y-4">
                  <div className="flex items-center gap-2">
                    <h3 className="text-base text-gray-700">ما هو التحدي الأكبر الذي تواجهه حالياً في جلب العملاء؟</h3>
                  </div>
                  <Select
                    onValueChange={(v) => handleChange("mainChallenge", v)}
                    value={formData.mainChallenge}
                  >
                    <SelectTrigger
                      className="!h-10 w-full"
                      aria-invalid={!!errors.mainChallenge}
                    >
                      <SelectValue placeholder="اختر التحدي" />
                    </SelectTrigger>
                    <SelectContent>
                      {challenges.map((c) => (
                        <SelectItem
                          key={c.value}
                          value={c.value}
                          className="text-lg py-3"
                        >
                          {c.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {errors.mainChallenge && (
                    <p className="text-red-500 text-sm mt-1 flex items-center gap-1">
                      <AlertCircle className="h-4 w-4" />
                      {errors.mainChallenge}
                    </p>
                  )}
                </div>
              </div>
            )}

            <div className="flex justify-between pt-6 border-t border-gray-200">
              {step > 1 ? (
                <Button
                  variant="outline"
                  onClick={handleBack}
                  className="font-semibold py-2 px-4 gap-2 bg-transparent hover:bg-[#0D1164]/10 transition-colors border border-gray-200"
                >
                  <ChevronRight className="h-5 w-5" />
                  رجوع
                </Button>
              ) : (
                <div></div>
              )}

              {step < totalSteps ? (
                <Button
                  onClick={handleNext}
                  className="font-semibold py-2 px-4 gap-2 bg-gradient-to-r from-[#0D1164] to-[#640D5F] hover:from-[#EA2264] hover:to-[#F78D60] transition-colors"
                >
                  التالي
                  <ChevronLeft className="h-5 w-5" />
                </Button>
              ) : (
                <Button
                  onClick={handleSubmit}
                  className="font-semibold py-2 px-4 gap-2 bg-gradient-to-r from-[#0D1164] to-[#640D5F] hover:from-[#EA2264] hover:to-[#F78D60] transition-colors"
                >
                  أحصل علي العملاء
                  <ChevronLeft className="h-5 w-5" />
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}