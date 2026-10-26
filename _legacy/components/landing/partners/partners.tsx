"use client";
import React from "react";
import { motion } from "framer-motion";
import Image from "next/image";

const Partners = () => {
  const Skill_data = [
    {
      skill_name: "Sva",
      Image: "/partners/gray/SVA.png",
      width: 120,
      height: 120,
    },
    {
      skill_name: "Green Plus",
      Image: "/partners/gray/green_plus.png",
      width: 120,
      height: 120,
    },
    {
      skill_name: "Evac",
      Image: "/partners/gray/evac.png",
      width: 120,
      height: 120,
    },
    {
      skill_name: "Nage7",
      Image: "/partners/gray/logog.png",
      width: 120,
      height: 120,
    },
    {
      skill_name: "Salleti",
      Image: "/partners/gray/salleti.png",
      width: 120,
      height: 120,
    },
    {
      skill_name: "Swift",
      Image: "/partners/gray/swift.png",
      width: 120,
      height: 120,
    },
    {
      skill_name: "Yellow",
      Image: "/partners/gray/yellow.png",
      width: 120,
      height: 120,
    },
  ];

  // Create copies for seamless loop
  const duplicatedData = [
    ...Skill_data,
    ...Skill_data,
    ...Skill_data,
    ...Skill_data,
    ...Skill_data,
    ...Skill_data,
    ...Skill_data,
  ];

  return (
    <section
      id="partners"
      className="flex flex-col items-center justify-center mt-1 sm:mt-2 md:mt-4 lg:mt-6 gap-6 sm:gap-8 md:gap-10 lg:gap-12 h-full relative overflow-hidden py-6 sm:py-8 md:py-10 lg:py-12"
      style={{ transform: "scale(0.9)" }}
    >
      <div className="w-full h-auto flex flex-col items-center justify-center">
        <motion.div className="text-lg sm:text-xl md:text-2xl lg:text-3xl text-gray-600 text-center px-4">
          شركات اعتمدت على{" "}
          <span className="text-xl sm:text-2xl md:text-3xl lg:text-4xl font-semibold bg-gradient-to-l from-[#EA2264] to-[#0D1164] bg-clip-text text-transparent">
            جوميكسو
          </span>{" "}
          لتنمية مبيعاتها
        </motion.div>
      </div>

      {/* Seamless Marquee Container */}
      <div className="w-full overflow-hidden relative" dir="ltr">
        <motion.div
          className="flex"
          animate={{
            x: ["0%", "-100%"],
          }}
          transition={{
            x: {
              repeat: Infinity,
              repeatType: "loop",
              duration: 40, // Slightly faster on mobile
              ease: "linear",
            },
          }}
          style={{ width: `${200}%` }}
        >
          {duplicatedData.map((image, index) => (
            <div
              key={index}
              className="mx-4 sm:mx-6 md:mx-8 flex-shrink-0 flex items-center justify-center"
              style={{ 
                // Responsive min-width
                minWidth: "clamp(60px, 20vw, 120px)"
              }}
            >
              <Image
                src={image.Image}
                width={image.width}
                height={image.height}
                alt={image.skill_name}
                className="object-contain grayscale hover:grayscale-0 transition-all duration-300 hover:scale-110"
                sizes="(max-width: 640px) 60px, (max-width: 768px) 80px, (max-width: 1024px) 100px, 120px"
                style={{
                  width: "clamp(40px, 15vw, 120px)",
                  height: "auto",
                }}
              />
            </div>
          ))}
        </motion.div>

        {/* Gradient fade effects on edges - responsive widths */}
        <div className="absolute top-0 left-0 w-10 sm:w-16 md:w-20 lg:w-24 h-full bg-gradient-to-r from-white dark:from-[#212121] to-transparent z-10 pointer-events-none"></div>
        <div className="absolute top-0 right-0 w-10 sm:w-16 md:w-20 lg:w-24 h-full bg-gradient-to-l from-white dark:from-[#212121] to-transparent z-10 pointer-events-none"></div>
        
        {/* Dark mode support for gradients */}
        <style jsx>{`
          @media (prefers-color-scheme: dark) {
            .gradient-mask {
              background: linear-gradient(to right, #212121 0%, transparent 100%);
            }
            .gradient-mask-right {
              background: linear-gradient(to left, #212121 0%, transparent 100%);
            }
          }
        `}</style>
      </div>

      {/* Mobile optimization - smaller gap and spacing */}
      <div className="block lg:hidden text-center px-4">
        <p className="text-xs sm:text-sm text-gray-500 mt-2">
          اسحب لرؤية المزيد من الشركات
        </p>
      </div>
    </section>
  );
};

export default Partners;