"use client";

import { useRef, useEffect } from "react";
import { cn } from "@/lib/utils";

export const ThreeDMarquee = ({
  images,
  className,
  variant = "interconnected",
  height = 300,
  columns = 4,
  speed = 0.5,
  perspective = 1200,
  rotateX = 45,
  rotateY = 0,
  rotateZ = -35,
  scale = 1.2,
  showGrid = true,
  overflow = "visible",
}: {
  images: string[];
  className?: string;
  variant?: "contained" | "interconnected" | "infinite";
  height?: number;
  columns?: number;
  speed?: number;
  perspective?: number;
  rotateX?: number;
  rotateY?: number;
  rotateZ?: number;
  scale?: number;
  showGrid?: boolean;
  overflow?: "hidden" | "visible" | "fade";
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  
  // Split the images array into specified columns
  const chunkSize = Math.ceil(images.length / columns);
  const chunks = Array.from({ length: columns }, (_, colIndex) => {
    const start = colIndex * chunkSize;
    return images.slice(start, start + chunkSize);
  });
  
  useEffect(() => {
    if (!containerRef.current) return;
    
    const container = containerRef.current;
    const marqueeColumns = container.querySelectorAll('.marquee-column');
    
    let animationFrame: number;
    
    const animate = () => {
      const time = Date.now() * 0.001;
      
      marqueeColumns.forEach((col, index) => {
        const columnSpeed = (index % 2 === 0 ? speed : speed * 1.3);
        const direction = index % 2 === 0 ? 1 : -1;
        const translateY = Math.sin(time * columnSpeed) * 40 * direction;
        
        (col as HTMLElement).style.transform = `translateY(${translateY}px)`;
      });
      
      animationFrame = requestAnimationFrame(animate);
    };
    
    animate();
    
    return () => {
      cancelAnimationFrame(animationFrame);
    };
  }, [speed]);
  
  const getContainerClasses = () => {
    const baseClasses = "mx-auto block relative mt-[80.8px]";
    
    switch (variant) {
      case "contained":
        return cn(
          baseClasses,
          "overflow-hidden shadow-xl border border-gray-200/50 dark:border-gray-800/50",
          `h-[calc(100vh-80.8px)]`,
          "max-sm:h-48"
        );
      case "interconnected":
        return cn(
          baseClasses,
          overflow === "hidden" ? "overflow-hidden" : "overflow-visible",
          `h-[calc(100vh-80.8px)]`,
          "max-sm:h-48"
        );
      case "infinite":
        return cn(
          baseClasses,
          "overflow-visible",
          `h-[calc(100vh-80.8px)]`,
          "max-sm:h-48"
        );
      default:
        return cn(baseClasses, `h-[calc(100vh-80.8px)]`);
    }
  };
  
  const getOverlayClasses = () => {
    if (overflow === "fade") {
      return (
        <>
          <div className="absolute top-0 left-0 right-0 h-16 bg-gradient-to-b from-white dark:from-gray-900 to-transparent pointer-events-none z-10" />
          <div className="absolute bottom-0 left-0 right-0 h-16 bg-gradient-to-t from-white dark:from-gray-900 to-transparent pointer-events-none z-10" />
          <div className="absolute top-0 bottom-0 left-0 w-16 bg-gradient-to-r from-white dark:from-gray-900 to-transparent pointer-events-none z-10" />
          <div className="absolute top-0 bottom-0 right-0 w-16 bg-gradient-to-l from-white dark:from-gray-900 to-transparent pointer-events-none z-10" />
        </>
      );
    }
    return null;
  };
  
  return (
    <div
      ref={containerRef}
      className={cn(getContainerClasses(), className)}
      style={{ 
        perspective: `${perspective}px`,
      }}
    >
      {getOverlayClasses()}
      
      <div className="flex items-center justify-center p-2 h-full">
        <div className="w-full h-full">
          <div
            style={{
              transform: `rotateX(${rotateX}deg) rotateY(${rotateY}deg) rotateZ(${rotateZ}deg) scale(${scale})`,
              width: "100%",
              height: "100%",
              transformStyle: "preserve-3d",
            }}
            className="relative grid h-full origin-center gap-1 md:gap-2 lg:gap-3 grid-cols-2 md:grid-cols-3 lg:grid-cols-4"
          >
            {chunks.map((subarray, colIndex) => (
              <div
                key={colIndex}
                className="marquee-column flex flex-col gap-1 md:gap-2 lg:gap-3 transition-transform duration-300 ease-out"
              >
                {showGrid && variant !== "contained" && (
                  <GridLineVertical 
                    className="-left-1 md:-left-2" 
                  />
                )}
                
                {variant === "infinite" ? (
                  <>
                    {[...subarray, ...subarray].map((image, imageIndex) => (
                      <ImageCard 
                        key={`${colIndex}-${imageIndex}`}
                        image={image}
                        imageIndex={imageIndex}
                        showGrid={showGrid}
                        variant={variant}
                      />
                    ))}
                  </>
                ) : (
                  subarray.map((image, imageIndex) => (
                    <ImageCard 
                      key={`${colIndex}-${imageIndex}`}
                      image={image}
                      imageIndex={imageIndex}
                      showGrid={showGrid}
                      variant={variant}
                    />
                  ))
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

const ImageCard = ({ image, imageIndex, showGrid, variant }: { image: string; imageIndex: number; showGrid?: boolean; variant?: string }) => (
  <div className="relative w-full h-full group">
    {showGrid && variant !== "contained" && (
      <GridLineHorizontal className="-top-1 md:-top-2" />
    )}
    <div className="relative overflow-hidden rounded-md shadow-lg hover:shadow-xl transition-all duration-300 group-hover:scale-105 bg-white dark:bg-gray-900 h-full">
      <img
        src={image}
        alt={`Gallery image ${imageIndex + 1}`}
        className={cn(
          "w-full h-full object-cover transition-transform duration-300", // <== fill cell
          variant === "contained" 
            ? "ring-1 ring-gray-950/5" 
            : "shadow-md dark:shadow-xl"
        )}
        loading="lazy"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
    </div>
  </div>
);


const GridLineHorizontal = ({
  className,
}: {
  className?: string;
}) => {
  return (
    <div
      className={cn(
        "absolute left-0 h-px w-full bg-gradient-to-r from-transparent via-gray-300/50 to-transparent dark:via-gray-600/50 z-20",
        className,
      )}
    />
  );
};

const GridLineVertical = ({
  className,
}: {
  className?: string;
}) => {
  return (
    <div
      className={cn(
        "absolute top-0 w-px h-full bg-gradient-to-b from-transparent via-gray-300/50 to-transparent dark:via-gray-600/50 z-20",
        className,
      )}
    />
  );
};

// Demo component
export const ThreeDMarqueeDemo = () => {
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
    "https://assets.aceternity.com/placeholders-and-vanish-input.png",
    "https://assets.aceternity.com/shooting-stars-and-stars-background.png",
  ];

  return (
    <div className="w-full max-w-6xl mx-auto space-y-12 p-8 bg-gradient-to-br from-gray-50 to-white dark:from-gray-900 dark:dark:to-gray-800">
      <div className="text-center space-y-4">
        <h1 className="text-4xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
          Compact 3D Marquee
        </h1>
        <p className="text-gray-600 dark:text-gray-400 max-w-2xl mx-auto">
          Ultra-compact 3D animated image gallery perfect for landing sections
        </p>
      </div>
      
      <div className="space-y-8">
        <div>
          <h2 className="text-xl font-semibold mb-4 text-gray-800 dark:text-gray-200">
            Compact Landing Style - Max 50vh
          </h2>
          <ThreeDMarquee 
            images={images} 
            variant="contained"
            overflow="visible"
            height={300}
            speed={0.4}
            rotateX={45}
            rotateZ={-35}
            scale={1.2}
            columns={4}
          />
        </div>
        
        <div>
          <h2 className="text-xl font-semibold mb-4 text-gray-800 dark:text-gray-200">
            Interconnected Compact
          </h2>
          <ThreeDMarquee 
            images={images} 
            variant="interconnected"
            overflow="visible"
            height={250}
            speed={0.3}
            columns={3}
          />
        </div>
      </div>
    </div>
  );
};