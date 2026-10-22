"use client";
import React, { useEffect, useState } from "react";
import { Button } from "../ui/button";
import Link from "next/link";
import Lottie from "lottie-react";
import GiftAnimation from "@/public/lottie/gift2.json"; // ملف اللوتي
import { Rocket } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

const Announcment = () => {
  const [showBar, setShowBar] = useState(false);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      if (window.scrollY > 100) {
        setShowBar(true);
        // Small delay to ensure the component is mounted before animation
        setTimeout(() => setIsVisible(true), 50);
      } else {
        setIsVisible(false);
        // Wait for animation to complete before hiding
        setTimeout(() => setShowBar(false), 300);
      }
    };

    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <AnimatePresence>
      {showBar && (
        <motion.div
          initial={{ opacity: 0, y: -100, scale: 0.8 }}
          animate={{ 
            opacity: isVisible ? 1 : 0, 
            y: isVisible ? 0 : -100,
            scale: isVisible ? 1 : 0.8
          }}
          exit={{ opacity: 0, y: -100, scale: 0.8 }}
          transition={{
            type: "spring",
            stiffness: 300,
            damping: 30,
            duration: 0.3
          }}
          className="fixed top-0 left-0 w-full z-50 bg-gradient-to-tl from-[#EA2264] to-[#EA2264] shadow-lg"
        >
          <div className="max-w-7xl mx-auto px-2 sm:px-4 lg:px-8 h-14 flex items-center justify-between gap-2 sm:gap-4">
            
            {/* Lottie Icon with Animation */}
            <motion.div 
              className="w-8 h-8 sm:w-10 sm:h-10 flex-shrink-0"
              initial={{ rotate: 0, scale: 0 }}
              animate={{ rotate: 360, scale: 1 }}
              transition={{
                delay: 0.2,
                type: "spring",
                stiffness: 200,
                damping: 15
              }}
            >
              <Lottie animationData={GiftAnimation} loop={true} />
            </motion.div>

            {/* Text with Stagger Animation */}
            <motion.p 
              className="flex-1 text-xs sm:text-sm md:text-base font-bold text-white text-center px-2"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1, duration: 0.3 }}
            >
              سجل حالا! أول{" "}
              <motion.span 
                className="font-extrabold"
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ delay: 0.3, type: "spring", stiffness: 300 }}
              >
                500 مشترك
              </motion.span>{" "}
              بياخدوا{" "}
              <motion.span 
                className="font-extrabold"
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ delay: 0.4, type: "spring", stiffness: 300 }}
              >
                ضعف الليدز مجانًا
              </motion.span>{" "}
              <motion.span
                initial={{ scale: 0, rotate: 0 }}
                animate={{ scale: 1, rotate: 360 }}
                transition={{ delay: 0.5, type: "spring", stiffness: 200 }}
              >
                🔥
              </motion.span>
            </motion.p>

            {/* CTA Button with Hover Animation */}
            <motion.div
              initial={{ opacity: 0, x: 50 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.2, duration: 0.3 }}
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
            >
              <Link href="/auth/signin" className="flex-shrink-0">
                <Button
                  size="sm"
                  className="flex items-center gap-1 sm:gap-2 bg-white hover:!bg-white hover:!text-[#640D5F] text-[#EA2264] font-semibold rounded-md hover:shadow-lg transition-all duration-300 px-3 sm:px-5 py-1.5 sm:py-2 text-xs sm:text-sm md:text-base shadow-md"
                >
                  <motion.span
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ delay: 0.6, type: "spring" }}
                  >
                    <Rocket className="w-4 h-4 sm:w-5 sm:h-5" />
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
            </motion.div>
          </div>

          {/* Progress Bar Indicator */}
          <motion.div 
            className="absolute bottom-0 left-0 h-1 bg-white/30 w-full"
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ delay: 0.8, duration: 0.5 }}
          >
            <motion.div 
              className="h-full bg-white"
              initial={{ width: "0%" }}
              animate={{ width: "100%" }}
              transition={{ delay: 1, duration: 2, ease: "easeInOut" }}
            />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default Announcment;