import Link from "next/link";
import { Phone, Mail, MapPin } from "lucide-react";
import Image from "next/image";

export function Footer() {
  return (
    <footer className="bg-gradient-to-tr from-[#0D1164] to-[#640D5F] border-t py-8 sm:py-10 lg:py-12 px-4 xs:px-6 sm:px-8 lg:px-12">
      <div className="container max-w-6xl mx-auto">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8 lg:gap-10">
          {/* Brand Section */}
          <div className="space-y-3 sm:space-y-4 text-center sm:text-right lg:col-span-2 lg:text-center xl:text-right xl:col-span-1">
            <div className="flex items-center justify-center sm:justify-start lg:justify-center xl:justify-start gap-2 sm:gap-3">
              <Image
                className="h-10 w-10 sm:h-12 sm:w-12 lg:h-14 lg:w-14"
                src="https://i.ibb.co/MypWM55j/GWLogo-White.png"
                alt="Logo"
                width={56}
                height={56}
              />
              <h2 className="text-xl sm:text-2xl font-bold text-white">جوميكسو</h2>
            </div>
            <p className="text-gray-300 text-sm sm:text-base leading-relaxed max-w-xs mx-auto sm:mx-0 lg:mx-auto xl:mx-0">
              منصة موثوقة للحصول على عملاء محققين ومؤهلين للشركات والمؤسسات
            </p>
          </div>

          {/* Combined Quick Links & Support */}
          <div className="space-y-3 sm:space-y-4 text-center sm:text-right">
            <h3 className="font-semibold text-white text-lg sm:text-base lg:text-lg">الروابط والدعم</h3>
            <div className="grid grid-cols-2 gap-x-4 gap-y-2 sm:gap-y-3 text-sm sm:text-base">
              {/* Quick Links Column */}
              <div className="space-y-2 sm:space-y-3">
                <Link
                  href="#features"
                  className="text-gray-300 hover:text-white transition-colors duration-200 block py-1"
                >
                  المميزات
                </Link>
                <Link
                  href="#how-it-works"
                  className="text-gray-300 hover:text-white transition-colors duration-200 block py-1"
                >
                  كيف يعمل
                </Link>
                <Link
                  href="#pricing"
                  className="text-gray-300 hover:text-white transition-colors duration-200 block py-1"
                >
                  الأسعار
                </Link>
                <Link
                  href="/request"
                  className="text-gray-300 hover:text-white transition-colors duration-200 block py-1"
                >
                  اطلب الآن
                </Link>
              </div>

              {/* Support Links Column */}
              <div className="space-y-2 sm:space-y-3">
                <Link
                  href="/privacy"
                  className="text-gray-300 hover:text-white transition-colors duration-200 block py-1"
                >
                  الخصوصية
                </Link>
                <Link 
                  href="/terms" 
                  className="text-gray-300 hover:text-white transition-colors duration-200 block py-1"
                >
                  الشروط
                </Link>
                <Link
                  href="/contact"
                  className="text-gray-300 hover:text-white transition-colors duration-200 block py-1"
                >
                  اتصل بنا
                </Link>
                <Link 
                  href="/faq" 
                  className="text-gray-300 hover:text-white transition-colors duration-200 block py-1"
                >
                  الأسئلة
                </Link>
              </div>
            </div>
          </div>

          {/* Contact Info */}
          <div className="space-y-3 sm:space-y-4 text-center sm:text-right">
            <h3 className="font-semibold text-white text-lg sm:text-base lg:text-lg">تواصل معنا</h3>
            <div className="space-y-2 sm:space-y-3 text-sm sm:text-base">
              <div className="flex items-center justify-center sm:justify-start gap-2 text-gray-300">
                <Phone className="h-4 w-4 sm:h-5 sm:w-5 flex-shrink-0" />
                <span>+20 100 123 4567</span>
              </div>
              <div className="flex items-center justify-center sm:justify-start gap-2 text-gray-300">
                <Mail className="h-4 w-4 sm:h-5 sm:w-5 flex-shrink-0" />
                <span>info@jowasel.com</span>
              </div>
              <div className="flex items-center justify-center sm:justify-start gap-2 text-gray-300">
                <MapPin className="h-4 w-4 sm:h-5 sm:w-5 flex-shrink-0" />
                <span>القاهرة، مصر</span>
              </div>
            </div>
          </div>
        </div>

        {/* Copyright Section */}
        <div className="border-t border-white/50 mt-6 sm:mt-8 lg:mt-10 pt-6 sm:pt-8 text-center">
          <p className="text-gray-300 text-xs sm:text-sm lg:text-base">
            &copy; 2025 جوميكسو . جميع الحقوق محفوظة.
          </p>
        </div>
      </div>
    </footer>
  );
}