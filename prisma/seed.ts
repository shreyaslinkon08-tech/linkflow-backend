import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const supportedLanguages = [
  "English",
  "Hindi",
  "Hinglish",
  "Odia",
  "Bengali",
  "Tamil",
  "Telugu",
  "Marathi",
  "Kannada",
  "Malayalam",
  "Gujarati",
  "Punjabi"
];

const crmStages = ["New", "Interested", "Follow-up", "Converted"];

const packs = [
  {
    slug: "gym-fitness",
    name: "Gym & Fitness",
    industry: "gym",
    description: "Lead capture, trial booking, pricing replies, membership renewals, and inactive member follow-up.",
    workflows: [
      {
        name: "New Lead Welcome",
        trigger: { type: "message_received" },
        conditions: [{ type: "keyword", value: "price" }],
        actions: [
          { type: "send_template", template: "gym_pricing_intro" },
          { type: "add_tag", tag: "Hot Lead" }
        ]
      },
      {
        name: "2 Day Trial Follow-up",
        trigger: { type: "inactivity_detected" },
        conditions: [{ type: "inactivity_duration", minutes: 2880 }],
        actions: [{ type: "AI_generate_reply", goal: "recover inactive gym lead" }]
      }
    ],
    templates: [
      {
        name: "gym_pricing_intro",
        category: "pricing",
        language: "hinglish",
        body: "Hi {{name}}, membership details share kar raha hu. Aap trial visit book karna chahenge?"
      }
    ],
    aiPrompts: {
      persona: "Friendly Indian gym sales assistant. Keep replies short, energetic, and helpful."
    },
    followUpLogic: {
      inactiveLeadAfterHours: 48,
      hotLeadKeywords: ["price", "trial", "membership", "offer"]
    }
  },
  {
    slug: "salon-spa",
    name: "Salon & Spa",
    industry: "salon",
    description: "Appointment booking, service catalog replies, offer follow-up, and reminder automation.",
    workflows: [
      {
        name: "Service Inquiry Reply",
        trigger: { type: "message_received" },
        conditions: [{ type: "keyword", value: "hair" }],
        actions: [{ type: "AI_generate_reply", goal: "answer salon service pricing" }]
      }
    ],
    templates: [
      {
        name: "salon_booking_prompt",
        category: "appointment",
        language: "hinglish",
        body: "Sure, booking kar dete hain. Aapko kaunsa time comfortable rahega?"
      }
    ],
    aiPrompts: {
      persona: "Warm salon receptionist who suggests slots and services politely."
    },
    followUpLogic: { inactiveLeadAfterHours: 24 }
  },
  {
    slug: "clinic",
    name: "Clinic",
    industry: "clinic",
    description: "Patient onboarding, appointment reminders, FAQ replies, and staff handoff.",
    workflows: [
      {
        name: "Appointment Inquiry",
        trigger: { type: "message_received" },
        conditions: [{ type: "keyword", value: "appointment" }],
        actions: [{ type: "AI_generate_reply", goal: "collect preferred clinic appointment slot" }]
      }
    ],
    templates: [
      {
        name: "clinic_visit_reminder",
        category: "reminder",
        language: "english",
        body: "Reminder: Your clinic visit is scheduled for {{time}}. Please carry previous reports if available."
      }
    ],
    aiPrompts: {
      persona: "Calm clinic front-desk assistant. Avoid medical diagnosis and escalate clinical questions."
    },
    followUpLogic: { inactiveLeadAfterHours: 12 }
  },
  {
    slug: "coaching",
    name: "Coaching Institute",
    industry: "coaching",
    description: "Course inquiries, fee reminders, demo class booking, and parent follow-up.",
    workflows: [
      {
        name: "Course Fee Inquiry",
        trigger: { type: "message_received" },
        conditions: [{ type: "keyword", value: "fees" }],
        actions: [{ type: "send_template", template: "coaching_fee_reply" }]
      }
    ],
    templates: [
      {
        name: "coaching_fee_reply",
        category: "pricing",
        language: "hinglish",
        body: "Fees course ke hisaab se vary karti hai. Aap class/course bata dijiye, exact details share kar deta hu."
      }
    ],
    aiPrompts: {
      persona: "Helpful coaching counselor focused on demo classes and admissions."
    },
    followUpLogic: { inactiveLeadAfterHours: 48 }
  },
  {
    slug: "restaurant",
    name: "Restaurant",
    industry: "restaurant",
    description: "Menu sharing, table booking, party inquiries, feedback, and repeat visit offers.",
    workflows: [
      {
        name: "Menu Request",
        trigger: { type: "message_received" },
        conditions: [{ type: "keyword", value: "menu" }],
        actions: [{ type: "send_template", template: "restaurant_menu_reply" }]
      }
    ],
    templates: [
      {
        name: "restaurant_menu_reply",
        category: "catalog",
        language: "english",
        body: "Here is our latest menu. Would you like to reserve a table for today?"
      }
    ],
    aiPrompts: {
      persona: "Friendly restaurant host who helps with menus, bookings, and offers."
    },
    followUpLogic: { inactiveLeadAfterHours: 8 }
  },
  {
    slug: "real-estate",
    name: "Real Estate",
    industry: "real-estate",
    description: "Property inquiries, site visit scheduling, lead qualification, and brochure sharing.",
    workflows: [
      {
        name: "Property Inquiry Qualification",
        trigger: { type: "message_received" },
        conditions: [{ type: "keyword", value: "property" }],
        actions: [{ type: "AI_generate_reply", goal: "qualify budget, location, and visit timeline" }]
      }
    ],
    templates: [
      {
        name: "real_estate_visit_prompt",
        category: "appointment",
        language: "hinglish",
        body: "Site visit schedule kar sakte hain. Aapka preferred day aur area bata dijiye."
      }
    ],
    aiPrompts: {
      persona: "Sharp but polite real estate sales assistant. Qualify budget, area, and timeline."
    },
    followUpLogic: { inactiveLeadAfterHours: 24 }
  }
];

async function main() {
  for (const pack of packs) {
    await prisma.businessPack.upsert({
      where: { slug: pack.slug },
      update: {
        name: pack.name,
        industry: pack.industry,
        description: pack.description,
        workflows: pack.workflows,
        templates: pack.templates,
        crmStages,
        aiPrompts: pack.aiPrompts,
        followUpLogic: pack.followUpLogic,
        isActive: true
      },
      create: {
        slug: pack.slug,
        name: pack.name,
        industry: pack.industry,
        description: pack.description,
        workflows: pack.workflows,
        templates: pack.templates,
        crmStages,
        aiPrompts: pack.aiPrompts,
        followUpLogic: pack.followUpLogic,
        isActive: true
      }
    });
  }

  console.log(`Seeded ${packs.length} business packs.`);
  console.log(`Default CRM stages: ${crmStages.join(", ")}`);
  console.log(`Supported languages: ${supportedLanguages.join(", ")}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
