/* eslint-disable react/no-unescaped-entities */
"use client";
import React from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Users,
  Sparkles,
  Zap,
  Bolt,
  ChartBar,
  BoltIcon,
  Timer,
  Headset,
  Star,
  GemIcon,
  Sparkle,
  Clock,
  Rocket,
} from "lucide-react";
import { motion } from "framer-motion";
import DotPattern from "@/components/magicui/dot-pattern";
import BlurIn from "@/components/magicui/blur-in";
import Link from "next/link";
import { Header } from "@/components/landing/header";
import { Footer } from "@/components/landing/footer";
import { Highlighter } from "@/components/magicui/highlighter";
import { ThreeDMarquee } from "@/components/ui/3d-marquee";
import { PricingList } from "@/components/landing/pricing/pricingList";
import Partners from "@/components/landing/partners/partners";
import Testimonials from "@/components/landing/testimonials";
import TrustProof from "@/components/landing/trustproof";
import FAQ from "@/components/landing/FAQ";
import { TrustKnowHow } from "@/components/landing/TrustKnowHow";
import Image from "next/image";
import Announcment from "@/components/landing/announcment";

const HomePage = () => {
  const MotionDiv = motion.div;

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.1,
        delayChildren: 0.2,
      },
    },
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: {
      opacity: 1,
      y: 0,
      transition: {
        duration: 0.5,
      },
    },
  };

  const images = [
    "https://assets.aceternity.com/cloudinary_bkp/3d-card.png",
    "https://assets.aceternity.com/animated-modal.png",
    "https://assets.aceternity.com/animated-testimonials.webp",
    "https://assets.aceternity.com/cloudinary_bkp/Tooltip_luwy44.png",
    "https://assets.aceternity.com/github-globe.png",
    "https://assets.aceternity.com/glare-card.png",
    "https://assets.aceternity.com/layout-grid.png",
    "https://assets.aceternity.com/flip-text.png",
    "https://assets.aceternity.com/hero-highlight.png",
    "https://assets.aceternity.com/carousel.webp",
  ];

  const FloatingElement = ({ children, delay = 0, className = "" }: { children: React.ReactNode; delay?: number; className?: string }) => (
    <motion.div
      className={`absolute ${className}`}
      animate={{
        y: [0, -10, 0],
        rotate: [0, 5, 0],
      }}
      transition={{
        duration: 4,
        repeat: Infinity,
        delay,
        ease: "easeInOut",
      }}
    >
      {children}
    </motion.div>
  );

  const FeatureIcon = ({ Icon, label, delay = 0 }: { Icon: React.ElementType; label: string; delay?: number }) => (
    <motion.div
      className="flex flex-col items-center space-y-2 text-gray-600 dark:text-white/80"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.6 }}
      whileHover={{ scale: 1.1, y: -5 }}
    >
      <div className="w-8 h-8 xs:w-10 xs:h-10 sm:w-12 sm:h-12 bg-white dark:bg-white/10 rounded-lg flex items-center justify-center backdrop-blur-sm border border-gray-200 dark:border-white/20">
        <Icon className="w-3 h-3 xs:w-4 xs:h-4 sm:w-5 sm:h-5 md:w-6 md:h-6" />
      </div>
      <span className="text-xs xs:text-sm font-medium text-center px-1">
        {label}
      </span>
    </motion.div>
  );

  return (
    <>
      <Announcment />
      <Header />
      <div className="w-full min-h-screen flex flex-col justify-center bg-white dark:bg-[#212121] overflow-x-hidden mt-[-80.8px]">
        {/* Hero Section */}
        <main className="relative min-h-screen w-full overflow-hidden dark:bg-[radial-gradient(97.14%_56.45%_at_51.63%_0%,_#32E0C4_0%,_#2BB3A3_20%,_#0D7377_50%,_#212121_100%)]">
          {/* Background Elements */}
          <DotPattern className="[mask-image:radial-gradient(100vw_circle_at_center,black,transparent)] md:[mask-image:radial-gradient(70vw_circle_at_center,black,transparent)] dark:[mask-image:radial-gradient(100vw_circle_at_center,white,transparent)] md:dark:[mask-image:radial-gradient(70vw_circle_at_center,white,transparent)]" />

          {/* Main Content */}
          <motion.div
            className="relative z-10 min-h-screen w-full flex items-center"
            variants={containerVariants}
            initial="hidden"
            animate="visible"
          >
            <div className="w-full max-w-none">
              <div className="grid lg:grid-cols-2 gap-3 sm:gap-4 lg:gap-6 xl:gap-8 2xl:gap-10 items-center min-h-screen py-16 sm:py-20 lg:py-0 px-4 sm:px-6 lg:px-8">
                {/* Left Column - Text Content */}
                <motion.div
                  className="space-y-4 sm:space-y-6 lg:space-y-8 w-full order-2 lg:order-1 lg:pr-4 xl:pr-6 2xl:pr-8 text-center lg:text-right"
                  variants={itemVariants}
                >
                  <div className="space-y-3 sm:space-y-4 lg:space-y-6">
                    {/* Badge */}
                    <motion.div
                      className="inline-flex items-center gap-2 
        bg-white/90 dark:bg-white/10 
        backdrop-blur-sm rounded-full px-3 py-1.5 sm:px-4 sm:py-2 
        border border-gray-200 dark:border-white/20
        shadow-sm"
                      initial={{ opacity: 0, scale: 0.8 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ delay: 0.2 }}
                    >
                      <Sparkles className="w-3 h-3 sm:w-4 sm:h-4 text-[#EA2264]" />
                      <span className="text-gray-700 dark:text-white text-xs sm:text-sm font-medium">
                        نضمن جودة الليدز بالذكاء الصناعي
                      </span>
                    </motion.div>
                    <div className="flex flex-col gap-4 sm:gap-4 lg:gap-4 xl:gap-6 2xl:gap-8">
                      {/* Main Heading */}
                      <BlurIn
                        word={
                          <div className="mt-2 sm:mt-4 leading-tight sm:leading-snug text-2xl sm:text-3xl lg:text-4xl xl:text-5xl">
                            <span className="font-bold text-[#0D1164]">
                              جو واصل
                            </span>
                            : ليدز جديدة مخصصة ليك ومؤكدة بالذكاء الاصطناعي.
                          </div>
                        }
                        className="text-2xl xs:text-3xl sm:text-4xl md:text-5xl lg:text-5xl xl:text-6xl 2xl:text-7xl 
                 text-gray-900 dark:text-white leading-tight"
                      />

                      {/* Sub Text */}
                      <motion.p
                        className="text-sm sm:text-base lg:text-lg xl:text-xl text-gray-600 dark:text-white/80 leading-relaxed max-w-2xl relative"
                        variants={itemVariants}
                      >
                        مع جو واصل هنوفرلك ليدز حديثة، مخصصة لمشروعك ومنطقتك.
                        <Highlighter action="underline" color="#F78D60">
                          جرب عينة مجانية
                        </Highlighter>{" "}
                        قبل الدفع، واستلم بيانات جاهزة للتواصل فورًا في أقل من
                        24 ساعة.
                      </motion.p>
                    </div>
                  </div>

                  {/* CTA Section */}
                  <motion.div
                    className="flex flex-col sm:flex-row items-center justify-start space-y-3 sm:space-y-0 sm:gap-4 lg:gap-6"
                    variants={itemVariants}
                  >
                    <Link
                      href="/auth/signin"
                      className="w-full sm:w-auto max-w-xs mx-auto lg:mx-0"
                    >
                      <Button
                        className="text-sm sm:text-base lg:text-lg px-6 py-3 sm:px-8 sm:py-4 lg:px-10 lg:py-5 w-full
      bg-gradient-to-r from-[#640D5F] to-[#EA2264] 
      hover:from-[#EA2264] hover:to-[#F78D60]
      text-white shadow-lg hover:shadow-xl transition-colors hover:cursor-pointer duration-300 rounded-lg"
                      >
                        <span className="flex items-center gap-2 justify-center">
                          <Zap className="w-4 h-4 sm:w-5 sm:h-5" />
                          <span>أحصل علي عملائك</span>
                        </span>
                      </Button>
                    </Link>
                  </motion.div>

                  {/* Feature Icons */}
                  <motion.div
                    className="flex justify-center lg:justify-start gap-3 sm:gap-4 md:gap-6 lg:gap-8 pt-4 sm:pt-6 lg:pt-8"
                    variants={itemVariants}
                  >
                    <FeatureIcon
                      Icon={Sparkle}
                      label="ليدز مؤهلة بالـ AI"
                      delay={0.6}
                    />
                    <FeatureIcon
                      Icon={Clock}
                      label="استلم خلال 24 ساعة"
                      delay={0.4}
                    />
                    <FeatureIcon Icon={Headset} label="دعم مستمر" delay={0.8} />
                  </motion.div>
                </motion.div>

                {/* Right Column - Image Content - Hidden on mobile, visible on lg+ */}
                <motion.div
                  className="relative w-full order-1 lg:order-2 hidden lg:flex justify-end"
                  variants={itemVariants}
                >
                  <div className="relative w-full">
                    {/* Gradient Circle - Original positioning */}
                    <div className="absolute top-[50%] right-40 translate-y-[-50%] aspect-square h-[120vh] rounded-full bg-gradient-to-b from-[#640D5F] to-[#EA2264]" />

                    {/* Laptop Image - Original positioning and size */}
                    <img
                      className="w-[600px] absolute z-20 top-[45%] right-0 translate-y-[-45%]"
                      src="https://i.ibb.co/Fbb0g1jL/373257859-11474952-1.png"
                      alt="جو واصل - احجز ليدزك بخطوات بسيطة"
                      loading="eager"
                    />
                  </div>
                </motion.div>
              </div>
            </div>
          </motion.div>

          {/* Bottom Gradient Fade */}
          <div
            className="absolute bottom-0 left-0 right-0 h-16 sm:h-24 lg:h-32 xl:h-40 
            bg-gradient-to-t from-white to-transparent
            dark:from-[#212121] dark:to-transparent 
            pointer-events-none"
          />
        </main>

        {/* Trust Proof Section */}
        <div id="TrustProof">
          <TrustProof />
        </div>

        {/* Partners Section */}
        <div id="Partners">
          <Partners />
        </div>

        {/* Trust KnowHow Section */}
        <div id="TrustKnowHow">
          <TrustKnowHow />
        </div>

        {/* Pricing Section */}
        <div id="PricingList">
          <PricingList />
        </div>

        {/* Testimonials Section */}
        {/* <div id="Testimonials">
          <Testimonials />
        </div> */}

        {/* FAQ Section */}
        <div id="FAQ">
          <FAQ />
        </div>

        {/* Final CTA Section */}
        <section className="w-full bg-gradient-to-r from-[#F78D60]/20 to-[#EA2264]/20  py-16 sm:py-20 lg:py-24">
          <div className="px-4 xs:px-6 sm:px-8 lg:px-12 text-center">
            <div className="max-w-4xl mx-auto space-y-6 sm:space-y-8">
              <h2 className="text-3xl sm:text-4xl lg:text-5xl xl:text-6xl font-bold text-zinc-800leading-tight">
                جاهز تبدأ في زيادة مبيعاتك؟
              </h2>
              <p className="text-lg sm:text-xl lg:text-2xl text-gray-600 max-w-2xl mx-auto">
                جرّب{" "}
                <span className="font-bold text-zinc-800">عينة مجانية</span>{" "}
                دلوقتي، ولو سجلت بدري 🎁 أول{" "}
                <span className="font-bold text-zinc-800">500 مشترك</span>{" "}
                هياخدوا{" "}
                <span className="font-bold text-[#EA2264]">
                  ضعف الليدز مجانًا
                </span>
                .
              </p>

              <Link href="/auth/signin" className="flex-shrink-0">
                <Button
                  size="sm"
                  className="text-lg sm:text-xl px-8 sm:px-12 py-4 sm:py-6 bg-gradient-to-r from-[#640D5F] to-[#EA2264] 
      hover:from-[#EA2264] hover:to-[#F78D60]
      text-white transition-all duration-300 rounded-lg font-bold shadow-2xl"
                >
                  <motion.span
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ delay: 0.6, type: "spring" }}
                  >
                    <Rocket className="w-5 h-5 sm:w-6 sm:h-6" />
                  </motion.span>
                  <motion.span
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.7 }}
                  >
                    ابدأ الآن
                  </motion.span>
                </Button>
              </Link>
            </div>
          </div>
        </section>
      </div>
      <Footer />
    </>
  );
};

const FeatureCard = ({
  icon,
  title,
  description,
}: {
  icon: any;
  title: any;
  description: any;
}) => (
  <Card className="bg-gray-100 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-800 hover:border-gray-300 dark:hover:border-gray-700 transition-colors">
    <CardContent className="p-4 sm:p-6">
      <div className="mb-3 sm:mb-4">{icon}</div>
      <h3 className="text-base sm:text-lg md:text-xl font-semibold text-gray-900 dark:text-white mb-2">
        {title}
      </h3>
      <p className="text-xs sm:text-sm md:text-base text-gray-600 dark:text-gray-300 leading-relaxed">
        {description}
      </p>
    </CardContent>
  </Card>
);

export default HomePage;
