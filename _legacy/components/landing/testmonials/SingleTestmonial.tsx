'use client'

import React from 'react'
import { CarouselItem } from '@/components/ui/carousel'
import { Avatar, AvatarFallback, AvatarImage } from '@radix-ui/react-avatar'

interface TestimonialProps {
  avatarSrc: string
  audioSrc: string
  name: string
  projectName: string
  testimonialText: string
}

const Testimonial: React.FC<TestimonialProps> = ({
  avatarSrc,
  audioSrc,
  name,
  projectName,
  testimonialText
}) => {
  return (
    <CarouselItem className="relative flex justify-center gap-x-12 max-md:gap-x-6 h-full px-16 max-md:px-8 py-2 max-md:flex-col max-md:gap-y-6">
            {/* Avatar Section - Right */}
        <img
          src={avatarSrc}
          alt={`${name} avatar`}
          className="h-full w-1/4 rounded-lg aspect-square object-cover shadow-lg border-2 border-white/20 max-md:w-32 max-md:h-32"
        />
      {/* Content Section - Left */}
      <div className="flex flex-col flex-1">
        {/* Testimonial Text */}
        <blockquote className="mb-8 max-md:mb-6">
          <p className="text-gray-100 text-base md:text-lg lg:text-xl leading-relaxed font-light italic">
            "{testimonialText}"
          </p>
        </blockquote>

        {/* Name and Project */}
        <div className="space-y-2">
          <h3 className="text-xl md:text-2xl lg:text-3xl text-white font-semibold leading-tight">
            {name}
          </h3>
          <p className="text-lg md:text-xl lg:text-2xl font-semibold text-transparent bg-clip-text bg-gradient-to-r from-[#EA2264] to-[#F78D60]">
            {projectName}
          </p>
        </div>
      </div>



      {/* Optional: Audio controls can be added here if needed */}
      {audioSrc && (
        <div className="mt-8 max-md:mt-6">
          <audio
            controls
            className="w-full max-w-md opacity-75 hover:opacity-100 transition-opacity"
          >
            <source src={audioSrc} type="audio/mpeg" />
            Your browser does not support the audio element.
          </audio>
        </div>
      )}
    </CarouselItem>
  )
}

export default Testimonial