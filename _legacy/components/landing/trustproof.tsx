import React from "react";
import { Star } from "lucide-react";

type Props = Record<string, never>;

const TrustProof = (props: Props) => {
  const renderStars = (rating: number) => {
    const fullStars = Math.floor(rating);
    const hasHalfStar = rating % 1 !== 0;
    const emptyStars = 5 - fullStars - (hasHalfStar ? 1 : 0);

    return (
      <div className="flex items-center justify-center lg:justify-start gap-1">
        {/* Full stars */}
        {Array.from({ length: fullStars }).map((_, index) => (
          <Star
            key={`full-${index}`}
            className="w-4 h-4 sm:w-5 sm:h-5 fill-yellow-400 text-yellow-400"
          />
        ))}
        {/* Half star */}
        {/* {hasHalfStar && (
          <div className="relative">
            <Star className="w-4 h-4 sm:w-5 sm:h-5 text-gray-300" />
            <div className="absolute inset-0 overflow-hidden w-1/2">
              <Star className="w-4 h-4 sm:w-5 sm:h-5 fill-yellow-400 text-yellow-400" />
            </div>
          </div>
        )} */}
        {/* Empty stars */}
        {Array.from({ length: emptyStars }).map((_, index) => (
          <Star key={`empty-${index}`} className="w-4 h-4 sm:w-5 sm:h-5 text-gray-300" />
        ))}
      </div>
    );
  };

  return (
    <div className="w-full py-8 sm:py-12 lg:py-16 px-4 sm:px-6 lg:px-8">
      <div className="w-full max-w-7xl mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 sm:gap-8 lg:gap-12 items-center">
          {/* Left Column - Main Content */}
          <div className="flex flex-col gap-3 sm:gap-4 lg:gap-6 order-2 lg:order-1 text-center lg:text-right">
            <h1 className="text-2xl xs:text-3xl sm:text-4xl md:text-5xl lg:text-4xl xl:text-5xl font-bold text-zinc-800 leading-tight">
              450+ شركة حول الشرق {" "}
              <span className="block sm:inline">
                <span className="bg-gradient-to-r from-[#EA2264] to-[#F78D60] bg-clip-text text-transparent">
                  أعتمدت علي جوميكسو
                </span>
              </span>
            </h1>

            <p className="text-gray-600 text-sm sm:text-base md:text-lg leading-relaxed max-w-lg mx-auto lg:mx-0">
              أصحاب الشركات، المطاعم، العيادات، والمكاتب العقارية وثقوا في
              بياناتنا وحصلوا على عملاء جدد أسرع وبأقل تكلفة تسويقية.
            </p>
          </div>

          {/* Right Column - Rating */}
          <div className="flex flex-col gap-3 sm:gap-4 lg:gap-6 order-1 lg:order-2 text-center lg:text-right">
            <div className="flex flex-col items-center lg:items-start gap-2 sm:gap-3">
              <div className="flex items-baseline gap-2 justify-center lg:justify-start">
                <span className="text-xl sm:text-2xl md:text-3xl text-zinc-800 font-bold">
                  5/
                </span>
                <span className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-bold text-zinc-800">
                  4.9
                </span>
              </div>
              <div className="w-full flex justify-center lg:justify-start">
                {renderStars(4.9)}
              </div>
            </div>

            <p className="text-gray-600 text-xs sm:text-sm md:text-base leading-relaxed max-w-md mx-auto lg:mx-0">
              معدّل رضا عملاؤنا 4.9/5 بفضل جودة الـ Leads، الفلترة الدقيقة،
              والدعم السريع عبر الواتساب. معظم عملائنا رجعوا يشتروا تاني بعد أول
              تجربة.
            </p>
          </div>
        </div>

        {/* Trust Indicators */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 lg:gap-6 mt-8 sm:mt-12 lg:mt-16 pt-6 sm:pt-8 lg:pt-12 border-t border-gray-200">
          <div className="text-center">
            <div className="text-xl sm:text-2xl md:text-3xl lg:text-4xl font-bold text-zinc-800">
              450+
            </div>
            <div className="text-xs sm:text-sm text-gray-600 mt-1">شركة حصلت على عملاء جدد</div>
          </div>
          <div className="text-center">
            <div className="text-xl sm:text-2xl md:text-3xl lg:text-4xl font-bold text-zinc-800">
              80K+
            </div>
            <div className="text-xs sm:text-sm text-gray-600 mt-1">Lead مُسلّم</div>
          </div>
          <div className="text-center">
            <div className="text-xl sm:text-2xl md:text-3xl lg:text-4xl font-bold text-zinc-800">
              4.9/5
            </div>
            <div className="text-xs sm:text-sm text-gray-600 mt-1">معدل رضا العملاء</div>
          </div>
          <div className="text-center">
            <div className="text-xl sm:text-2xl md:text-3xl lg:text-4xl font-bold text-zinc-800">
              24 ساعة
            </div>
            <div className="text-xs sm:text-sm text-gray-600 mt-1">متوسط وقت تسليم الداتا</div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TrustProof;