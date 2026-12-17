"use client";

import { driver, type DriveStep, type Side } from "driver.js";
import "driver.js/dist/driver.css";

/** "Try it in 60 seconds": a short guided tour, shown once per browser. */
export type TourName = "home" | "project";

const KEY: Record<TourName, string> = { home: "br.tour.home", project: "br.tour.project" };

type Stop = { el?: string; title: string; text: string; side?: Side };

const STOPS: Record<TourName, Stop[]> = {
  home: [
    {
      title: "BriefReady in 60 seconds",
      text: "Turn a vague client message into a brief where every fact quotes the client. Five quick stops.",
    },
    {
      el: '[data-tour="paste"]',
      title: "Paste a client message",
      text: "A WhatsApp message, an email or a voice note. Nothing is guessed: a fact only counts if the client's own words say it.",
    },
    {
      el: '[data-tour="samples"]',
      title: "No client handy? Try a sample",
      text: "Tap “Bakery website”, then Review message. From the review you can send the client an answer link in Hindi or 10 other languages.",
      side: "top",
    },
    {
      el: '[data-tour="chat-sample"]',
      title: "Import a whole WhatsApp chat",
      text: "Two weeks of messages and voice notes, reviewed day by day. Each decision gets a dated history, and a change of mind becomes a question.",
      side: "bottom",
    },
    {
      el: '[data-tour="call-sample"]',
      title: "Live call",
      text: "Put the client on speaker and decisions tick off as they are said. Try the 48-second sample call.",
      side: "bottom",
    },
    {
      el: "#home-checklist",
      title: "Any kind of client work",
      text: "Website, app, branding, video, books, events, or “Make one for my trade…” and the AI drafts your checklist.",
    },
  ],
  project: [
    {
      el: '[data-tour="message"]',
      title: "What the client actually said",
      text: "Green: confirmed, with the quote. Yellow: unclear. Pink: two things that can't both be true. Click any mark to see its evidence.",
    },
    {
      el: '[data-tour="brief"]',
      title: "The brief",
      text: "Built only from confirmed facts. Everything else says “To be confirmed” until the client answers.",
      side: "left",
    },
    {
      el: '[data-tour="answer-link"]',
      title: "Send the questions",
      text: "The client answers on their phone, in their language, by tapping or speaking. Open the link yourself to see what they get.",
      side: "top",
    },
  ],
};

function shown(sel: string): Element | null {
  const el = document.querySelector(sel);
  return el && el.getClientRects().length > 0 ? el : null;
}

/** Starts a tour now. Stops whose element isn't on screen (e.g. the Brief tab on a phone) are skipped. */
export function startTour(name: TourName): boolean {
  const steps: DriveStep[] = [];
  for (const s of STOPS[name]) {
    const popover = { title: s.title, description: s.text, side: s.side };
    if (!s.el) steps.push({ popover });
    else {
      const element = shown(s.el);
      if (element) steps.push({ element, popover });
    }
  }
  if (steps.filter((s) => s.element).length === 0) return false;
  try {
    localStorage.setItem(KEY[name], "1");
  } catch {
    /* private mode: the tour may show again, which is fine */
  }
  driver({
    steps,
    showProgress: true,
    progressText: "{{current}} of {{total}}",
    nextBtnText: "Next",
    prevBtnText: "Back",
    doneBtnText: "Got it",
    popoverClass: "br-tour",
    stagePadding: 6,
    stageRadius: 14,
    overlayOpacity: 0.55,
    animate: !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  }).drive();
  return true;
}

/**
 * Shows a tour the first time only. Automated browsers (our end-to-end tests, review bots)
 * never get it, so it can't sit on top of what they click. `needs` must be on screen first.
 */
export function autoTour(name: TourName, needs?: string) {
  if (navigator.webdriver || document.querySelector("dialog[open], .driver-popover")) return;
  try {
    if (localStorage.getItem(KEY[name])) return;
  } catch {
    return;
  }
  if (needs && !shown(needs)) return;
  startTour(name);
}
