/** Synthetic demo conversations (not real clients). */
export interface Sample {
  id: string;
  label: string;
  text: string;
  /** a plausible client reply to the questions, so the loop can be demoed */
  reply?: string;
  /** a later message after agreement, to demo Scope Shield */
  later?: string;
}

export const SAMPLES: Sample[] = [
  {
    id: "bakery",
    label: "Bakery website",
    text: "Hi! Need a modern website for my bakery ASAP, keep it simple, with online orders and delivery tracking. I'll send photos. Something like the Starbucks site would be nice.",
    reply:
      "Thanks! Live in 2 weeks please, before 20 Dec. Pages: Home, Menu, About and Contact. Customers pay on pickup, so no online payment. Just show 'out for delivery' status, no live map. Budget is ₹30,000. I already have the domain. Done means all 4 pages live on my domain with 2 rounds of changes.",
    later: "Hey, can we also add a blog and a Hindi version? Also the menu page should show prices.",
  },
  {
    id: "classic",
    label: "The classic",
    text: "Build a modern website quickly",
    reply: "It's for my interior design studio. Need Home, Projects, About, Contact. Contact form is enough. Within 3 weeks. Budget 20k. I'll write the text and send photos.",
    later: "Can you also make an app version for Android?",
  },
  {
    id: "gym",
    label: "Hinglish gym app",
    text: "Bhai mujhe apne gym ke liye ek app chahiye, Android pe. Members login kar sake aur fees pay kar sake. Budget thoda kam hai, around 20k. Jaldi chahiye, next month se membership start hai.",
    reply: "Sirf Android chahiye. Login phone number se. Fees UPI se pay ho. 1 Jan tak chahiye. Play Store pe tum hi daal dena, account hai mere paas. Design simple, black aur red colour.",
    later: "Ek aur cheez, trainers ke liye alag login bhi chahiye aur diet plan section bhi daal do.",
  },
  {
    id: "clinic",
    label: "Contradicting clinic",
    text: "Looking for someone to make a simple 5 page website for our clinic. Patients should be able to book appointments, pay online, and log in to see reports. Low budget please, we're a small practice. Maybe 8 pages if needed.",
  },
  {
    id: "logo",
    label: "Tea brand logo",
    text: "We're launching a small organic tea brand called Leafy Hills. Need a logo and packaging design, clean and premium, like the Apple style. Deadline is 20 Dec, budget is ₹15,000. We will share our colour preferences.",
  },
];
