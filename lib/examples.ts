import { sample, sampleReply } from "./scope";
export const examples = [
  {
    name: "Clothing store",
    text: sample,
    reply: sampleReply,
    focus: "Online ordering",
  },
  {
    name: "Dental clinic",
    text: "We need a website for our dental clinic with online booking. Our budget is ₹35,000. I want a clean look. Can we launch by March 5? We also discussed March 10.",
    reply:
      "Use Calendly. Launch by March 10. We will provide the text and images for all 5 pages.",
    focus: "Conflicting dates",
  },
  {
    name: "Photography",
    text: "I need a portfolio website with a photo gallery. I have a budget of $1,200. I'd love a minimalist look and a launch soon. No online payments.",
    reply: "Include 6 pages. I will provide the images. Launch by June 12.",
    focus: "Content and exclusions",
  },
  {
    name: "Bakery",
    text: "We need a website for our bakery. Customers should be able to design a custom cake. Budget ₹25,000.",
    reply:
      "Let customers choose a cake size and upload a design. No online payments.",
    focus: "Try the Gemini check",
  },
];
