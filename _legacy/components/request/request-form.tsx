"use client";

import type React from "react";
import { useState } from "react";
import { useRouter } from "next/navigation";
import axios from "axios";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import {
  Sparkles,
  Zap,
  Shield,
  Clock,
  CheckCircle,
  X,
  MapPin,
  Globe,
} from "lucide-react";

interface RequestFormProps {
  userId: string;
}

const industries = [
  "التكنولوجيا والبرمجيات",
  "التسويق الرقمي والإعلانات",
  "الاستشارات المالية والمحاسبة",
  "العقارات والتطوير العقاري",
  "التعليم والتدريب",
  "الصحة والطب والعيادات",
  "التجارة الإلكترونية",
  "الخدمات القانونية والمحاماة",
  "السياحة والسفر والضيافة",
  "المطاعم والمقاهي",
  "الصناعات الغذائية والمشروبات",
  "الموضة والأزياء والجمال",
  "خدمات السيارات والنقل",
  "اللوجستيات والشحن",
  "الزراعة والإنتاج الحيواني",
  "البناء والمقاولات",
  "الطاقة والبيئة",
  "الإعلام والنشر",
  "المنظمات غير الربحية والجمعيات",
  "الرياضة واللياقة البدنية",
  "الفنون والترفيه",
  "الأثاث والديكور",
  "الأجهزة الإلكترونية والكهربائية",
  "أخرى",
];

const countries = [
  "مصر",
  "السعودية",
  "الإمارات",
  "قطر",
  "الكويت",
  "البحرين",
  "عمان",
  "اليمن",
  "الأردن",
  "لبنان",
  "سوريا",
  "العراق",
  "فلسطين",
  "ليبيا",
  "تونس",
  "الجزائر",
  "المغرب",
  "موريتانيا",
  "السودان",
  "الصومال",
  "جيبوتي",
  "جزر القمر",
];

const citiesByCountry: { [key: string]: string[] } = {
  مصر: [
    "مصر كلها",
    "القاهرة",
    "الجيزة",
    "الإسكندرية",
    "الشرقية",
    "القليوبية",
    "البحيرة",
    "كفر الشيخ",
    "الغربية",
    "المنوفية",
    "الدقهلية",
    "دمياط",
    "بورسعيد",
    "الإسماعيلية",
    "السويس",
    "شمال سيناء",
    "جنوب سيناء",
    "البحر الأحمر",
    "أسوان",
    "الأقصر",
    "قنا",
    "سوهاج",
    "أسيوط",
    "المنيا",
    "بني سويف",
    "الفيوم",
    "الوادي الجديد",
    "مطروح",
  ],
  السعودية: [
    "السعودية كلها",
    "الرياض",
    "جدة",
    "مكة المكرمة",
    "المدينة المنورة",
    "الدمام",
    "الخبر",
    "الظهران",
    "أبها",
    "الطائف",
    "بريدة",
    "تبوك",
    "خميس مشيط",
    "الهفوف",
    "الجبيل",
    "حائل",
    "نجران",
    "ينبع",
    "الباحة",
    "عرعر",
    "سكاكا",
    "جازان",
    "القطيف",
    "الخرج",
    "الأحساء",
  ],
  الإمارات: [
    "الإمارات كلها",
    "دبي",
    "أبوظبي",
    "الشارقة",
    "عجمان",
    "أم القيوين",
    "رأس الخيمة",
    "الفجيرة",
    "العين",
    "الذيد",
  ],
  قطر: [
    "قطر كلها",
    "الدوحة",
    "الريان",
    "الوكرة",
    "أم صلال",
    "الخور",
    "الذخيرة",
    "دخان",
    "مسيعيد",
    "الشمال",
    "الشحانية",
  ],
  الكويت: [
    "الكويت كلها",
    "مدينة الكويت",
    "حولي",
    "الفروانية",
    "الأحمدي",
    "الجهراء",
    "مبارك الكبير",
  ],
  البحرين: [
    "البحرين كلها",
    "المنامة",
    "المحرق",
    "الرفاع",
    "مدينة حمد",
    "مدينة عيسى",
    "سترة",
    "الدراز",
  ],
  عمان: [
    "عمان كلها",
    "مسقط",
    "صلالة",
    "نزوى",
    "صور",
    "صحار",
    "الرستاق",
    "البريمي",
    "عبري",
    "بهلاء",
  ],
  اليمن: [
    "اليمن كلها",
    "صنعاء",
    "عدن",
    "تعز",
    "الحديدة",
    "إب",
    "ذمار",
    "المكلا",
    "صعدة",
    "مأرب",
  ],
  الأردن: [
    "الأردن كلها",
    "عمان",
    "إربد",
    "الزرقاء",
    "الرصيفة",
    "وادي السير",
    "العقبة",
    "السلط",
    "المفرق",
    "جرش",
    "مادبا",
    "الكرك",
    "الطفيلة",
    "معان",
    "عجلون",
  ],
  لبنان: [
    "لبنان كلها",
    "بيروت",
    "طرابلس",
    "صيدا",
    "صور",
    "زحلة",
    "النبطية",
    "بعلبك",
    "جونيه",
    "بعبدا",
  ],
  سوريا: [
    "سوريا كلها",
    "دمشق",
    "حلب",
    "حمص",
    "حماة",
    "اللاذقية",
    "دير الزور",
    "الرقة",
    "درعا",
    "السويداء",
    "طرطوس",
    "إدلب",
    "الحسكة",
    "القامشلي",
  ],
  العراق: [
    "العراق كلها",
    "بغداد",
    "البصرة",
    "الموصل",
    "أربيل",
    "كربلاء",
    "النجف",
    "السليمانية",
    "الديوانية",
    "الرمادي",
    "الناصرية",
    "العمارة",
    "الكوت",
    "بعقوبة",
    "الحلة",
    "سامراء",
    "كركوك",
    "دهوك",
  ],
  فلسطين: [
    "فلسطين كلها",
    "القدس",
    "غزة",
    "الخليل",
    "نابلس",
    "رام الله",
    "بيت لحم",
    "جنين",
    "طولكرم",
    "قلقيلية",
    "سلفيت",
    "أريحا",
    "طوباس",
    "رفح",
    "خان يونس",
  ],
  ليبيا: [
    "ليبيا كلها",
    "طرابلس",
    "بنغازي",
    "مصراتة",
    "الزاوية",
    "بيدا",
    "صبراتة",
    "زليتن",
    "أجدابيا",
    "درنة",
    "توكرة",
    "سرت",
  ],
  تونس: [
    "تونس كلها",
    "تونس العاصمة",
    "صفاقس",
    "سوسة",
    "القيروان",
    "بنزرت",
    "قابس",
    "أريانة",
    "قفصة",
    "المنستير",
    "تطاوين",
    "مدنين",
    "جندوبة",
    "الكاف",
    "توزر",
    "القصرين",
    "سيدي بوزيد",
    "زغوان",
    "باجة",
    "نابل",
    "المهدية",
    "بن عروس",
    "منوبة",
    "سليانة",
  ],
  الجزائر: [
    "الجزائر كلها",
    "الجزائر العاصمة",
    "وهران",
    "قسنطينة",
    "عنابة",
    "بلعباس",
    "باتنة",
    "جيجل",
    "سطيف",
    "سيدي بلعباس",
    "بسكرة",
    "تبسة",
    "تلمسان",
    "بجاية",
    "تيارت",
    "البليدة",
    "بوعريريج",
    "ورقلة",
    "سوق أهراس",
    "غرداية",
  ],
  المغرب: [
    "المغرب كلها",
    "الدار البيضاء",
    "الرباط",
    "فاس",
    "مراكش",
    "أغادير",
    "طنجة",
    "مكناس",
    "وجدة",
    "تطوان",
    "الصويرة",
    "القنيطرة",
    "بني ملال",
    "الناظور",
    "آسفي",
    "العرائش",
    "خريبكة",
    "الجديدة",
  ],
  موريتانيا: [
    "موريتانيا كلها",
    "نواكشوط",
    "نواديبو",
    "كيهيدي",
    "روصو",
    "كيفة",
    "آطار",
    "شنقيط",
    "ولاتة",
  ],
  السودان: [
    "السودان كلها",
    "الخرطوم",
    "أم درمان",
    "بحري",
    "بورتسودان",
    "كسلا",
    "القضارف",
    "أبيي",
    "الأبيض",
    "نيالا",
    "الفاشر",
    "جوبا",
    "واو",
    "ملكال",
  ],
  الصومال: [
    "الصومال كلها",
    "مقديشو",
    "هرجيسا",
    "بوساسو",
    "بربرة",
    "كسمايو",
    "بيدوا",
    "مركا",
    "قردو",
  ],
  جيبوتي: [
    "جيبوتي كلها",
    "مدينة جيبوتي",
    "علي صبيح",
    "ديخيل",
    "تاجورة",
    "أوبوك",
  ],
  "جزر القمر": ["جزر القمر كلها", "موروني", "موتسامودو", "فومبوني", "دومني"],
};

export function RequestForm({ userId }: RequestFormProps) {
  const [formData, setFormData] = useState({
    title: "",
    industry: "",
    country: "مصر", // Default to Egypt
    location: ["مصر كلها"], // Default to "مصر كلها"
    details: "",
  });
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [showLocationDropdown, setShowLocationDropdown] = useState(false);
  const router = useRouter();

  const handleChange = (field: string, value: string) => {
    if (field === "country") {
      // When country changes, reset location to "[Country] كلها"
      const defaultLocation = `${value} كلها`;
      setFormData((prev) => ({
        ...prev,
        [field]: value,
        location: [defaultLocation],
      }));
    } else {
      setFormData((prev) => ({
        ...prev,
        [field]: value,
      }));
    }
  };

  const handleLocationChange = (location: string, checked: boolean) => {
    const countryDefault = `${formData.country} كلها`;

    setFormData((prev) => {
      let newLocations = [...prev.location];

      if (location === countryDefault) {
        // If "[Country] كلها" is selected, clear all other selections
        if (checked) {
          newLocations = [countryDefault];
        } else {
          newLocations = [];
        }
      } else {
        // If any specific location is selected, remove "[Country] كلها"
        if (checked) {
          newLocations = newLocations.filter((loc) => loc !== countryDefault);
          newLocations.push(location);
        } else {
          newLocations = newLocations.filter((loc) => loc !== location);
          // If no locations selected, default back to "[Country] كلها"
          if (newLocations.length === 0) {
            newLocations = [countryDefault];
          }
        }
      }

      return {
        ...prev,
        location: newLocations,
      };
    });
  };

  const removeLocation = (locationToRemove: string) => {
    const countryDefault = `${formData.country} كلها`;

    setFormData((prev) => {
      let newLocations = prev.location.filter(
        (loc) => loc !== locationToRemove
      );
      // If no locations left, default to "[Country] كلها"
      if (newLocations.length === 0) {
        newLocations = [countryDefault];
      }
      return {
        ...prev,
        location: newLocations,
      };
    });
  };

  const getCurrentCities = () => {
    return citiesByCountry[formData.country] || [`${formData.country} كلها`];
  };

  // In the handleSubmit function of RequestForm component
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError("");
    setSuccess("");

    if (
      !formData.title ||
      !formData.industry ||
      !formData.country ||
      formData.location.length === 0 ||
      !formData.details
    ) {
      setError("يرجى ملء جميع الحقول المطلوبة");
      setIsLoading(false);
      return;
    }

    try {
      const { data } = await axios.post("/api/tickets", {
        title: formData.title,
        industry: formData.industry,
        country: formData.country,
        cities: formData.location, // Send cities array directly
        details: formData.details,
        userId,
      });

      setSuccess("تم إنشاء الطلب بنجاح! سيتواصل معك فريقنا قريباً");
      setTimeout(() => {
        router.push("/dashboard");
      }, 2000);
    } catch (err: any) {
      setError(err.response?.data?.error || "حدث خطأ في إنشاء الطلب");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="w-full">
      <div className="text-start mb-8">
        <div className="flex gap-2 items-center">
            <Sparkles className="h-7 w-7 text-[#640D5F]" />
          <h2 className="text-2xl font-bold bg-gradient-to-r from-[#0D1164] to-[#640D5F] bg-clip-text text-transparent">
            نموذج طلب العملاء
          </h2>
        </div>
        <p className="text-[#640D5F] mt-2">
          املأ النموذج وسنكون معك خطوة بخطوة
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {error && (
          <Alert
            variant="destructive"
            className="bg-[#EA2264]/10 border-[#EA2264] text-[#640D5F]"
          >
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {success && (
          <Alert className="border-green-200 bg-green-50 text-green-800">
            <AlertDescription>{success}</AlertDescription>
          </Alert>
        )}

        {/* ✅ عنوان الطلب */}
        <div className="space-y-2">
          <Label htmlFor="title" className="text-[#0D1164] font-medium">
            عنوان الطلب *
          </Label>
          <Input
            id="title"
            type="text"
            value={formData.title}
            onChange={(e) => handleChange("title", e.target.value)}
            placeholder="مثال: طلب عملاء لشركة تسويق"
            className="text-right border-[#0D1164]/20 focus:border-[#EA2264] focus:ring-[#EA2264]/20"
            required
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="industry" className="text-[#0D1164] font-medium">
            التخصص / المجال *
          </Label>
          <Select
            value={formData.industry}
            onValueChange={(value) => handleChange("industry", value)}
          >
            <SelectTrigger className="border-[#0D1164]/20 focus:border-[#EA2264] focus:ring-[#EA2264]/20">
              <SelectValue placeholder="اختر التخصص" />
            </SelectTrigger>
            <SelectContent>
              {industries.map((industry) => (
                <SelectItem key={industry} value={industry}>
                  {industry}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Country Selection */}
        <div className="space-y-2">
          <Label
            htmlFor="country"
            className="text-[#0D1164] font-medium flex items-center gap-2"
          >
            <Globe className="h-4 w-4" />
            الدولة *
          </Label>
          <Select
            value={formData.country}
            onValueChange={(value) => handleChange("country", value)}
          >
            <SelectTrigger className="border-[#0D1164]/20 focus:border-[#EA2264] focus:ring-[#EA2264]/20">
              <SelectValue placeholder="اختر الدولة" />
            </SelectTrigger>
            <SelectContent className="max-h-60 overflow-y-auto">
              {countries.map((country) => (
                <SelectItem key={country} value={country}>
                  {country}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Enhanced Location Selection */}
        <div className="space-y-3">
          <Label className="text-[#0D1164] font-medium flex items-center gap-2">
            <MapPin className="h-4 w-4" />
            المدينة / المنطقة *
          </Label>

          {/* Selected Locations Display */}
          <div className="flex flex-wrap gap-2 min-h-[40px] p-3 border border-[#0D1164]/20 rounded-md bg-gray-50">
            {formData.location.map((location) => (
              <Badge
                key={location}
                variant="secondary"
                className="bg-gradient-to-r from-[#0D1164] to-[#640D5F] text-white flex items-center gap-1"
              >
                {location}
                {location !== `${formData.country} كلها` && (
                  <X
                    className="h-3 w-3 cursor-pointer hover:bg-white/20 rounded-full"
                    onClick={() => removeLocation(location)}
                  />
                )}
              </Badge>
            ))}
          </div>

          {/* Location Selection Button */}
          <Button
            type="button"
            variant="outline"
            className="w-full border-[#0D1164]/20 hover:bg-[#0D1164]/5"
            onClick={() => setShowLocationDropdown(!showLocationDropdown)}
          >
            {showLocationDropdown
              ? "إخفاء الخيارات"
              : `اختيار مناطق في ${formData.country}`}
          </Button>

          {/* Location Options */}
          {showLocationDropdown && (
            <div className="border border-[#0D1164]/20 rounded-md p-4 bg-white max-h-60 overflow-y-auto">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {getCurrentCities().map((city) => (
                  <div
                    key={city}
                    className="flex items-center space-x-2 space-x-reverse"
                  >
                    <Checkbox
                      id={city}
                      checked={formData.location.includes(city)}
                      onCheckedChange={(checked) =>
                        handleLocationChange(city, checked as boolean)
                      }
                      className="data-[state=checked]:bg-[#0D1164] data-[state=checked]:border-[#0D1164]"
                    />
                    <Label
                      htmlFor={city}
                      className={`text-sm cursor-pointer ${
                        city.includes("كلها")
                          ? "font-bold text-[#0D1164]"
                          : "text-[#640D5F]"
                      }`}
                    >
                      {city}
                    </Label>
                  </div>
                ))}
              </div>
            </div>
          )}

          <p className="text-xs text-[#640D5F]">
            يمكنك اختيار مناطق متعددة أو "{formData.country} كلها" للاستهداف
            الشامل
          </p>
        </div>

        <div className="space-y-2">
          <Label htmlFor="details" className="text-[#0D1164] font-medium">
            تفاصيل الطلب *
          </Label>
          <Textarea
            id="details"
            value={formData.details}
            onChange={(e) => handleChange("details", e.target.value)}
            placeholder="اكتب تفاصيل طلبك: التخصص، المدينة، شروط إضافية، أمثلة عن العملاء المستهدفين..."
            className="min-h-32 text-right border-[#0D1164]/20 focus:border-[#EA2264] focus:ring-[#EA2264]/20"
            required
          />
          <p className="text-sm text-[#640D5F]">
            كن محدداً قدر الإمكان لنتمكن من تقديم أفضل خدمة لك
          </p>
        </div>

        <Button
          type="submit"
          className="w-full py-6 text-lg font-medium bg-gradient-to-r from-[#EA2264] to-[#F78D60] hover:from-[#640D5F] hover:to-[#EA2264] text-white shadow-lg hover:shadow-xl transition-colors duration-300"
          disabled={isLoading}
        >
          {isLoading ? (
            <span className="flex items-center gap-2">
              <Clock className="h-5 w-5 animate-spin" />
              جاري إرسال الطلب...
            </span>
          ) : (
            <span className="flex items-center gap-2">
              <Zap className="h-5 w-5" />
              إرسال الطلب
            </span>
          )}
        </Button>

        {/* Trust indicators */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-6 border-t border-[#0D1164]/10">
          <div className="flex items-center gap-2 text-center">
            <div className="p-2 bg-gradient-to-r from-[#0D1164]/10 to-[#640D5F]/10 rounded-lg">
              <Shield className="h-4 w-4 text-[#0D1164]" />
            </div>
            <span className="text-sm text-[#640D5F]">بيانات محمية</span>
          </div>
          <div className="flex items-center gap-2 text-center">
            <div className="p-2 bg-gradient-to-r from-[#EA2264]/10 to-[#F78D60]/10 rounded-lg">
              <Clock className="h-4 w-4 text-[#EA2264]" />
            </div>
            <span className="text-sm text-[#640D5F]">رد خلال 24 ساعة</span>
          </div>
          <div className="flex items-center gap-2 text-center">
            <div className="p-2 bg-gradient-to-r from-[#0D1164]/10 to-[#640D5F]/10 rounded-lg">
              <CheckCircle className="h-4 w-4 text-[#0D1164]" />
            </div>
            <span className="text-sm text-[#640D5F]">عينة مجانية</span>
          </div>
        </div>

        <div className="text-center text-sm text-[#640D5F]">
          <p>سيتواصل معك فريقنا خلال 24 ساعة لتوضيح التفاصيل وتحديد السعر</p>
        </div>
      </form>
    </div>
  );
}
