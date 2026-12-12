import type { gsap } from "gsap";
import type { RefObject } from "react";
import { useEffect, useRef } from "react";

/** Progressive enhancement: server content stays readable without the animation chunk. */
export function useLandingMotion(root: RefObject<HTMLDivElement | null>, paused: boolean) {
  const timelines = useRef<gsap.core.Timeline[]>([]);
  const pauseState = useRef(paused);
  const playback = useRef<() => void>(() => {});
  pauseState.current = paused;
  useEffect(() => {
    let disposed = false;
    let cleanup: (() => void) | undefined;
    import("gsap")
      .then(({ gsap }) => {
        if (disposed || !root.current) return;
        const element = root.current;
        const media = gsap.matchMedia();
        media.add(
          "(prefers-reduced-motion: no-preference)",
          () => {
            const entrance = gsap.timeline({ defaults: { ease: "power3.out" } });
            entrance.from(".messenger-demo", {
              y: 46,
              rotationX: 5,
              opacity: 0,
              duration: 1.1,
              delay: 0.2,
            });
            entrance.from(
              ".motion-float",
              { y: 30, scale: 0.88, opacity: 0, stagger: 0.14, duration: 0.8 },
              0.5,
            );
            entrance.from(
              ".demo-message",
              { y: 12, opacity: 0, stagger: 0.18, duration: 0.5 },
              0.85,
            );
            const float = gsap.timeline({
              repeat: -1,
              yoyo: true,
              defaults: { ease: "sine.inOut", duration: 3.6 },
            });
            float
              .to(".scene-note", { y: -12, rotation: -7 }, 0)
              .to(".floating-call", { y: 10, rotation: 7 }, 0)
              .to(".floating-message", { y: -8 }, 0);
            timelines.current = [entrance, float];
            let sceneVisible = true;
            const updatePlayback = () => {
              if (pauseState.current) entrance.progress(1);
              for (const timeline of timelines.current)
                timeline.paused(pauseState.current || document.hidden || !sceneVisible);
            };
            playback.current = updatePlayback;
            const observer = new IntersectionObserver(([entry]) => {
              sceneVisible = entry?.isIntersecting ?? false;
              updatePlayback();
            });
            const scene = element.querySelector(".conversation-stage");
            if (scene) observer.observe(scene);
            const onVisibility = () => updatePlayback();
            document.addEventListener("visibilitychange", onVisibility);
            updatePlayback();
            return () => {
              observer.disconnect();
              document.removeEventListener("visibilitychange", onVisibility);
              timelines.current = [];
              playback.current = () => {};
            };
          },
          element,
        );
        cleanup = () => media.revert();
      })
      .catch((error: unknown) => {
        // Motion is optional; preserve the fully rendered page if its chunk cannot load.
        console.warn("Alloo animation enhancement could not load", error);
      });
    return () => {
      disposed = true;
      cleanup?.();
    };
  }, [root]);
  useEffect(() => {
    pauseState.current = paused;
    playback.current();
  }, [paused]);
}
