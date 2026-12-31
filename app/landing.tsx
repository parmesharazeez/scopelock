"use client";
import { useState, useRef } from "react";
import {
  Menu,
  X,
  MessageSquareText,
  Check,
  ShoppingCart,
  MessagesSquare,
  ClipboardCheck,
  HelpCircle,
} from "lucide-react";
import s from "./landing.module.css";

const options = [
  {
    name: "WhatsApp orders",
    icon: MessagesSquare,
    reply: "“Send the shirt and size to WhatsApp. No online payments.”",
    tasks: [
      "Let shoppers choose a shirt and size.",
      "Open WhatsApp with the selected details.",
    ],
    excluded: "Online payments",
  },
  {
    name: "Website checkout",
    icon: ShoppingCart,
    reply:
      "“Let shoppers choose a shirt and size, then pay on the site. No chat orders.”",
    tasks: [
      "Build a cart with shirt and size selection.",
      "Connect payments and show the order result.",
    ],
    excluded: "WhatsApp ordering",
  },
];
export function Example() {
  const [selected, choose] = useState(0);
  const option = options[selected];
  return (
    <div className={s.panel}>
      <div className={s.caption}>
        <MessageSquareText />
        Client request
      </div>
      <p>
        “I need a modern website for my clothing brand with{" "}
        <mark>online ordering</mark>. Budget around ₹20,000. Can we launch
        ASAP?”
      </p>
      <div className={s.choiceLabel}>Choose the client’s reply</div>
      <div className={s.choices}>
        {options.map(({ name, icon: Icon }, i) => (
          <button
            key={name}
            onClick={() => choose(i)}
            aria-pressed={selected === i}
          >
            <Icon />
            {name}
          </button>
        ))}
      </div>
      <div aria-live="polite" aria-atomic="true">
        <div key={option.name} className={s.result}>
          <p>{option.reply}</p>
          <div className={s.caption}>
            <ClipboardCheck />
            Deliverables
          </div>
          <ul>
            {option.tasks.map((t) => (
              <li key={t}>
                <Check />
                {t}
              </li>
            ))}
          </ul>
          <div className={s.excluded}>
            <X />
            Excluded · {option.excluded}
          </div>
        </div>
      </div>
      <div className={s.pending}>
        <HelpCircle />
        Still open · Launch date, style, product count and content
      </div>
    </div>
  );
}

export function LandingMenu() {
  const [open, toggle] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  return (
    <div
      className={s.menu}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) toggle(false);
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          toggle(false);
          trigger.current?.focus();
        }
      }}
    >
      <button
        className={s.burger}
        ref={trigger}
        aria-controls="sections"
        aria-expanded={open}
        aria-label={open ? "Close menu" : "Open menu"}
        onClick={() => toggle(!open)}
      >
        {open ? <X /> : <Menu />}
      </button>
      <div
        role="navigation"
        aria-label="Page sections"
        id="sections"
        className={s.sections}
        data-open={open}
        onClick={() => toggle(false)}
      >
        <a href="#how-it-works">How it works</a>
        <a href="#example">Live example</a>
        <a href="#faq">FAQ</a>
      </div>
    </div>
  );
}
