"use client";
import React from "react";
import Image from "next/image";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/components/ui/carousel";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { cn } from "@/utils/cn";
import SingleTestimonial from "./SingleTestmonial";

const Testimonials: React.FC = () => {
  return (
    <div
      id="testimonials"
      className="w-full px-8 md:px-16 z-20 flex flex-col gap-y-8 my-16 max-w-[1000px] mx-auto"
    >
      <h1 className="text-4xl font-bold text-zinc-800 text-center leading-snug mb-5">
        تعليقات شركائنا
      </h1>
      <div className="flex flex-col gap-2 items-center">
        <p className="gap-2 text-gray-400 text-sm hidden max-md:flex">
          <ArrowRight className="w-5 h-5" /> اسحب البطاقة للاستماع إلى المزيد من
          التعليقات
        </p>
        <Carousel
          className={cn(
            "w-full border bg-slate-100 border-white/10 rounded-[15px] py-8 transition flex flex-row-reverse"
          )}
        >
          <CarouselContent className="flex flex-row-reverse">
            <SingleTestimonial
              avatarSrc="/testmonials/alafiya.jpg"
              audioSrc="/testmonials/voices/alafiya_voice.opus"
              name="مروان العجمي"
              projectName="عضو مجلس ادارة جمعية العافية"
              testimonialText="أول شغلة بالنسبة للموقع كتير بتشكرك كان ما شاء الله يعني علي الوقت الي اتفقنا عليه ما كان فيه أي تأخير أبدا بخدمات كتير ممتازة و ان شاء الله يقدم الي فيه الخير و يكون فيه شغل لقدام بيناتنا ان شاء الله تعالي"
            />
            <SingleTestimonial
              avatarSrc="/testmonials/sallati.jpg"
              audioSrc="/testmonials/voices/sallati_voice.mp3"
              name="المهندس عمر"
              projectName="موقع صالتي"
              testimonialText="السلام عليكم, للأمانة شرفني التعامل مع شركة جوبايت, بالذات مع المهندس أدهم, لأنه كنا نعاني من عدة مشاكل كان موقعنا جاهز و لكن عندنا بعض الأخطاء و بعض التعديلات كانت تحتاج وقت و ميزانية أكثر من المعتاد, فا كانوا جدا سريعين بالتعامل و جدا دقيقين في مواعيدهم و شغلهم أنصح فيهم و نقول موفقين يارب"
            />
            {/* <SingleTestimonial
              avatarSrc="/testmonials/nage7.jpg"
              audioSrc="/testmonials/voices/nage7_voice.opus"
              name="أحمد صفا"
              projectName="مدير تسويق منصة ناجح"
              testimonialText="السلام عليكم و رحمة الله انا تعامل مع شركة جوبايت كان عندي مشروع كانوا ماسكينلي إياه, الصراحة التسليم كان في الوقت المناسب و الفيتشرز كانوا يعني فوق ما توقعت بزيادة و بشكرهم كتير يعني علي شغلهم و علي أخلاقهم كمان و الشغل كان كتير حلو يعني و الظابط و الديزاين  يعني ما شاء الله كل شيء كان حلو"
            /> */}
            <SingleTestimonial
              avatarSrc="/testmonials/zeyad.jpg"
              audioSrc="/testmonials/voices/zeyad_voice.mp3"
              name="مستر زياد"
              projectName="مشروع سويفت"
              testimonialText="اتشرفت جدا بالتعامل مع شركة جوبايت, لأن كان بالنسبالي التعامل مع أي شركة كانت أهم حاجة بالنسبالي الراحة في التعامل و والوضوح في التعامل و هما كانوا بصراحة واضحين جدا و مميزين جدا في التعامل الصراحة, فا أشكر الشركة جدا"
            />
            <SingleTestimonial
              avatarSrc="/testmonials/m3en.jpg"
              audioSrc="/testmonials/voices/m3en_voice.mp3"
              name="معين محمد"
              projectName="متدرب جوبايت"
              testimonialText="السلام عليكم و رحمة الله, انا معين طالب هندسة برمجيات , في الحقيقة انا اتدربت في شركة جوبايت سوفتوير و يعني قبل ما اتدرب فيا اتدرب في شركات تانية كتير و لاحظت في جوبايت انها شركة متميزة جدا في تاعملهم و تسليمهم المشروع للعميل, يعني دايما قبل الوقت المتفق عليه, و بيقدموا للعميل ميزات مش موجودة في الاتفاق أساسا و زيادة يعني, زيادة علي ذالك انهم يساعدوا العميل في عملية التسويق, التجربة معهم كانت مرة ممتازة و الشركة ما شاء الله يعني, شيء فوق المتوقع, شكرا جزيلا"
            />
          </CarouselContent>
          <CarouselNext className="text-gray-900 hover:text-gray-200" />
          <CarouselPrevious className="text-gray-900 hover:text-gray-200" />
        </Carousel>
      </div>
    </div>
  );
};

export default Testimonials;
