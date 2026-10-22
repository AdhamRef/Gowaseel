import React from "react";
import { cn } from "@/lib/utils";
import Image from "next/image";
import createGlobe from "cobe";
import { useEffect, useRef } from "react";
import { motion } from "framer-motion";
import { IconBrandYoutubeFilled } from "@tabler/icons-react";
import Link from "next/link";

export function FeaturesSectionDemo() {
  const features = [
    {
      title: "إنشاء مواقع ويب احترافية بسهولة", // Create Professional Websites Easily
      description:
        "بناء مواقع ويب مذهلة للوكالات والمهنيين والشركات بدون برمجة، باستخدام واجهتنا البديهية.", // Build stunning websites for agencies, professionals, and businesses without coding, using our intuitive interface.
      skeleton: (
        <img
          src="https://cdn.dribbble.com/userupload/10645151/file/original-8f834c0d92d938b1415f093b6c708b26.jpg?resize=1504x1128&vertical=center"
          className="rounded-lg"
        />
      ),
      className:
        "col-span-1 lg:col-span-3 border-b lg:border-r dark:border-neutral-800",
    },
    {
      title: "قوالب قابلة للتخصيص لكل صناعة", // Customizable Templates for Every Industry
      description:
        "اختر من القوالب المخصصة للصناعات المصممة للأطباء والمحامين والاستشاريين وأكثر للبدء بسرعة.", // Choose from industry-specific templates designed for doctors, lawyers, consultants, and more to start quickly.
      skeleton: <SkeletonTwo />,
      className: "border-b col-span-1 lg:col-span-3 dark:border-neutral-800",
    },
  ];

  return (
    <div className="relative z-20 py-4 lg:py-10 max-w-7xl mx-auto" dir="rtl">
      <div className="px-8">
        <h4 className="text-3xl lg:text-5xl lg:leading-tight max-w-5xl mx-auto text-center tracking-tight font-medium text-[#212121] dark:text-white">
          محمل بميزات قوية للمحترفين{" "}
          {/* Loaded with Powerful Features for Professionals */}
        </h4>

        <p className="text-sm lg:text-base max-w-2xl my-4 mx-auto text-neutral-500 text-center font-normal dark:text-neutral-300">
          من القوالب القابلة للتخصيص إلى النشر السريع، يجعل ويبني بناء موقع ويب
          احترافي أمراً سهلاً. مصمم لمساعدتك في الوصول إلى العملاء وتنمية عملك.{" "}
          {/* From customizable templates to fast deployment, ويبني makes building a professional website effortless. Designed to help you reach clients and grow your business. */}
        </p>
      </div>

      <div className="relative">
        <div className="grid grid-cols-1 lg:grid-cols-6 mt-12 xl:border rounded-md dark:border-[#32E0C4]/40">
          {features.map((feature) => (
            <FeatureCard key={feature.title} className={feature.className}>
              <FeatureTitle>{feature.title}</FeatureTitle>
              <FeatureDescription>{feature.description}</FeatureDescription>
              <div className="h-full w-full !mt-5">{feature.skeleton}</div>
            </FeatureCard>
          ))}
        </div>
      </div>
    </div>
  );
}

const FeatureCard = ({
  children,
  className,
}: {
  children?: React.ReactNode;
  className?: string;
}) => {
  return (
    <div className={cn(`p-4 sm:p-8 relative overflow-hidden`, className)}>
      {children}
    </div>
  );
};

const FeatureTitle = ({ children }: { children?: React.ReactNode }) => {
  return (
    <p className="max-w-5xl mx-auto text-right tracking-tight text-[#212121] dark:text-white text-xl md:text-2xl md:leading-snug">
      {children}
    </p>
  );
};

const FeatureDescription = ({ children }: { children?: React.ReactNode }) => {
  return (
    <p
      className={cn(
        "text-sm md:text-base max-w-4xl text-right mx-auto",
        "text-neutral-500 font-normal dark:text-neutral-300",
        "text-right max-w-sm mx-0 md:text-sm my-2"
      )}
    >
      {children}
    </p>
  );
};

export const SkeletonOne = () => {
  return (
    <div className="relative flex py-8 px-2 gap-10 h-full">
      <div className="w-full p-5 mx-auto bg-white dark:bg-neutral-900 shadow-2xl group h-full">
        <div className="flex flex-1 w-full h-full flex-col space-y-2">
          <Image
            src="/linear.webp"
            alt="header"
            width={800}
            height={800}
            className="h-full w-full aspect-square object-cover object-left-top rounded-sm"
          />
        </div>
      </div>

      <div className="absolute bottom-0 z-40 inset-x-0 h-60 bg-gradient-to-t from-white dark:from-[#212121] via-white dark:via-[#212121] to-transparent w-full pointer-events-none" />
      <div className="absolute top-0 z-40 inset-x-0 h-60 bg-gradient-to-b from-white dark:from-[#212121] via-transparent to-transparent w-full pointer-events-none" />
    </div>
  );
};

export const SkeletonThree = () => {
  return (
    <Link
      href="https://www.youtube.com/watch?v=RPa3_AD1_Vs"
      target="__blank"
      className="relative flex gap-10 h-full group/image"
    >
      <div className="w-full mx-auto bg-transparent dark:bg-transparent group h-full">
        <div className="flex flex-1 w-full h-full flex-col space-y-2 relative">
          <IconBrandYoutubeFilled className="h-20 w-20 absolute z-10 inset-0 text-red-500 m-auto" />
          <Image
            src="https://assets.aceternity.com/fireship.jpg"
            alt="header"
            width={800}
            height={400}
            className="h-full w-full aspect-square object-cover object-center rounded-sm blur-none group-hover/image:blur-md transition-all duration-200"
          />
        </div>
      </div>
    </Link>
  );
};

export const SkeletonTwo = () => {
  const images = [
    "https://images.nightcafe.studio/jobs/svDVdvGidjRc8tqsDRjW/svDVdvGidjRc8tqsDRjW--1--djnjt.jpg?tr=w-1600,c-at_max",
    "https://aquent.com/wp-content/uploads/2024/02/Header-Image-1x1-45.webp",
    "https://market-resized.envatousercontent.com/previews/files/452146725/Cover.jpg?w=590&h=300&cf_fit=crop&crop=top&format=auto&q=85&s=d52b7bc8231b4493b75c0d02c9070ee1f1b476629c7c756877f448457473b838",
    "https://static1.squarespace.com/static/656f4e4dababbd7c042c4946/657236350931ee4538eea52c/657236430931ee4538eec103/1713227207603/ai-anxiety-1x1.jpg?format=1500w",
    "https://aquent.com/wp-content/uploads/2024/02/Header-Image-1x1-45.webp",
    "https://imgcdn.stablediffusionweb.com/2024/6/12/0d2807f6-64c3-402b-ba4f-d92c6cf29bd7.jpg",
    "https://market-resized.envatousercontent.com/previews/files/452146725/Cover.jpg?w=590&h=300&cf_fit=crop&crop=top&format=auto&q=85&s=d52b7bc8231b4493b75c0d02c9070ee1f1b476629c7c756877f448457473b838",
    "https://aquent.com/wp-content/uploads/2024/02/Header-Image-1x1-45.webp",
  ];

  const imageVariants = {
    whileHover: {
      scale: 1.1,
      rotate: 0,
      zIndex: 100,
    },
    whileTap: {
      scale: 1.1,
      rotate: 0,
      zIndex: 100,
    },
  };

  return (
    <div className="relative flex flex-col items-start p-8 gap-6 h-full overflow-hidden">
      <div className="flex flex-row -ml-20">
        {images.slice(0, 4).map((image, idx) => (
          <motion.div
            variants={imageVariants}
            key={"images-first" + idx}
            style={{
              rotate: Math.random() * 20 - 10,
            }}
            whileHover="whileHover"
            whileTap="whileTap"
            className="rounded-xl -mr-4 mt-4 p-1 bg-white dark:bg-neutral-800 dark:border-neutral-700 border border-neutral-100 flex-shrink-0 overflow-hidden"
          >
            <Image
              src={image}
              alt="bali images"
              width="500"
              height="500"
              className="rounded-lg h-20 w-20 md:h-40 md:w-40 object-cover flex-shrink-0"
            />
          </motion.div>
        ))}
      </div>
      <div className="flex flex-row">
        {images.slice(4, 8).map((image, idx) => (
          <motion.div
            key={"images-second" + idx}
            style={{
              rotate: Math.random() * 20 - 10,
            }}
            variants={imageVariants}
            whileHover="whileHover"
            whileTap="whileTap"
            className="rounded-xl -mr-4 mt-4 p-1 bg-white dark:bg-neutral-800 dark:border-neutral-700 border border-neutral-100 flex-shrink-0 overflow-hidden"
          >
            <Image
              src={image}
              alt="bali images"
              width="500"
              height="500"
              className="rounded-lg h-20 w-20 md:h-40 md:w-40 object-cover flex-shrink-0"
            />
          </motion.div>
        ))}
      </div>

      <div className="absolute left-0 z-[100] inset-y-0 w-20 bg-gradient-to-r from-white dark:from-[#212121] to-transparent h-full pointer-events-none" />
      <div className="absolute right-0 z-[100] inset-y-0 w-20 bg-gradient-to-l from-white dark:from-[#212121] to-transparent h-full pointer-events-none" />
    </div>
  );
};

export const SkeletonFour = () => {
  return (
    <div className="h-60 md:h-60 flex flex-col items-center relative bg-transparent dark:bg-transparent mt-10">
      <Globe className="absolute -right-10 md:-right-10 -bottom-80 md:-bottom-72" />
    </div>
  );
};

export const Globe = ({ className }: { className?: string }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let phi = 0;

    if (!canvasRef.current) return;

    const globe = createGlobe(canvasRef.current, {
      devicePixelRatio: 2,
      width: 600 * 2,
      height: 600 * 2,
      phi: 0,
      theta: 0,
      dark: 1,
      diffuse: 1.2,
      mapSamples: 16000,
      mapBrightness: 6,
      baseColor: [0.3, 0.3, 0.3],
      markerColor: [0.1, 0.8, 1],
      glowColor: [1, 1, 1],
      markers: [
        // longitude latitude
        { location: [37.7595, -122.4367], size: 0.03 },
        { location: [40.7128, -74.006], size: 0.1 },
      ],
      onRender: (state) => {
        // Called on every animation frame.
        // `state` will be an empty object, return updated params.
        state.phi = phi;
        phi += 0.01;
      },
    });

    return () => {
      globe.destroy();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      style={{ width: 600, height: 600, maxWidth: "100%", aspectRatio: 1 }}
      className={className}
    />
  );
};
