"use client";
import React, { useRef, useEffect, useState } from "react";
import Image from "next/image";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselApi,
} from "@/components/ui/carousel";
import { ArrowLeft, ArrowRight, Play, Square } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/utils/cn";
import SingleTestimonial from "./testmonials/SingleTestmonial";

const Testimonials: React.FC = () => {
  const [api, setApi] = useState<CarouselApi>();
  const [current, setCurrent] = useState(0);
  const [count, setCount] = useState(0);
  const [isAutoPlaying, setIsAutoPlaying] = useState(true);
  const [hasUserInteracted, setHasUserInteracted] = useState(false);

  // Auto-play functionality - only if user hasn't interacted
  useEffect(() => {
    if (!api || !isAutoPlaying || hasUserInteracted) return;

    const interval = setInterval(() => {
      api.scrollNext();
    }, 3000);

    return () => clearInterval(interval);
  }, [api, isAutoPlaying, hasUserInteracted]);

  // Track current slide and total count
  useEffect(() => {
    if (!api) return;

    setCount(api.scrollSnapList().length);
    setCurrent(api.selectedScrollSnap());

    api.on("select", () => {
      setCurrent(api.selectedScrollSnap());
    });

    // Detect manual navigation (swipe, drag, etc.)
    api.on("pointerDown", () => {
      setHasUserInteracted(true);
      setIsAutoPlaying(false);
    });

    // (Embla v8 has no "dragStart" event; pointerDown above covers touch.)
  }, [api]);

  // Stop auto-play permanently on user interaction
  const handleDotClick = (index: number) => {
    if (!api) return;
    setHasUserInteracted(true);
    setIsAutoPlaying(false);
    api.scrollTo(index);
  };

  return (
    <div className="flex flex-col gap-4 items-center">
    <div
      id="testimonials"
      className="w-full border bg-gradient-to-tr from-[#0D1164] to-[#640D5F] border-white/10 py-8 transition"
    >
      {/* <h1 className="text-4xl font-bold text-center text-white leading-snug mb-5">
        أراء شركاؤنا
      </h1> */}
      <div className="flex flex-col items-center">
        <p className="gap-2 text-gray-400 text-sm hidden max-md:flex">
          <ArrowRight className="w-5 h-5" /> اسحب الكرت لسماع المزيد من الأراء
        </p>
        
        <Carousel
          className={cn(
            "w-full max-w-5xl rounded-[15px] py-8 transition"
          )}
          setApi={setApi}
          opts={{
            align: "start",
            loop: true,
          }}
        >
          <CarouselContent>
            <SingleTestimonial
              avatarSrc="/testmonials/sallati.jpg"
              audioSrc="/testmonials/voices/sallati_voice.mp3"
              name="المهندس عمر"
              projectName="موقع صالتي"
              testimonialText="السلام عليكم, للأمانة شرفني التعامل مع شركة جوبايت, بالذات مع
  المهندس أدهم, لأنه كنا نعاني من عدة مشاكل كان موقعنا جاهز و لكن
  عندنا بعض الأخطاء و بعض التعديلات كانت تحتاج وقت و ميزانية أكثر من
  المعتاد, فا كانوا جدا سريعين بالتعامل و جدا دقيقين في مواعيدهم و
  شغلهم أنصح فيهم و نقول موفقين يارب"
            />
            <SingleTestimonial
              avatarSrc="/testmonials/zeyad.jpg"
              audioSrc="/testmonials/voices/zeyad_voice.mp3"
              name="مستر زياد"
              projectName="مشروع سويفت"
              testimonialText="اتشرفت جدا بالتعامل مع شركة جوبايت, لأن كان بالنسبالي التعامل مع أي شركة كانت أهم حاجة بالنسبالي الراحة في التعامل و والوضوح في التعامل و هما كانوا بصراحة واضحين جدا و مميزين جدا في التعامل الصراحة, فا أشكر الشركة جدا"
            />
          </CarouselContent>
        </Carousel>


      </div>
      
    </div>
        {/* Navigation Dots */}
<div className="flex gap-2 items-center">
          {Array.from({ length: count }).map((_, index) => (
            <button
              key={index}
              onClick={() => handleDotClick(index)}
              className={cn(
                "w-3 h-3 rounded-full transition-all duration-300 hover:scale-125",
                current === index
                  ? "bg-gradient-to-r from-[#EA2264] to-[#640D5F] shadow-lg scale-110"
                  : "bg-gradient-to-r from-[#EA2264]/40 to-[#640D5F]/40 hover:bg-gradient-to-r hover:from-[#EA2264]/60 hover:to-[#640D5F]/60"
              )}
              aria-label={`Go to testimonial ${index + 1}`}
            />
          ))}
          
        </div>
    </div>
  );
}

export default Testimonials;