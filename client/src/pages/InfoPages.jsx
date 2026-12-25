import { Link } from 'react-router-dom';
import { useI18n } from '@/i18n';
import { PageHeader } from '@/components/shared';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

// About and Terms. Long prose, so each language's text sits here rather than in the key-by-key dictionaries.
// Every promise below describes what the code does today; change the text when the code changes.
const REPO = 'https://github.com/urmee111/shottikina';
const ISSUES = `${REPO}/issues`;
const UPDATED = '2026-12-26';

const ABOUT = {
  en: {
    title: 'About ShottiKina',
    description: '"Shotti kina" means "is it true?" We help Bangladeshi workers check a job offer before they pay, and stay with them until they are safe abroad.',
    sections: [
      ['Why we built it', [
        'Many workers pay brokers far more than the legal fee, and the salary or job promised at home changes after they arrive. By the time the truth is clear, the money is gone.',
        'ShottiKina puts the offer, the receipt and the contract side by side while the worker can still ask questions, hold back a payment or get help.',
      ]],
      ['What it does', [
        'Anyone can check a job message for scam signs and look up a recruiting licence in a daily copy of the official BMET RAIMS registry, without an account.',
        'With a free account a worker can check documents against each other, follow each step of the journey, log wages abroad, ask an expert and file a complaint.',
      ]],
      ['Who we are', [
        'An independent project made in Bangladesh, first built for the GenHacks Open 2026 hackathon. We are not a government office and are not connected with BMET, any ministry or any recruiting agency.',
        'The code is open for anyone to read on GitHub.',
      ]],
      ['How we decide', [
        'Fixed, tested rules make every decision. AI only reads documents or messages when you allow it, and explains. We publish how well the checks work, including where they fail.',
      ]],
    ],
    links: { method: 'How we measure', terms: 'Terms and privacy', github: 'Code on GitHub', contact: 'Contact us on GitHub' },
    help: 'Need help now? Call the expatriate helpline 16135.',
  },
  bn: {
    title: 'সত্যি কিনা সম্পর্কে',
    description: '"সত্যি কিনা" মানে "আসলেই কি সত্যি?" টাকা দেওয়ার আগে চাকরির প্রস্তাব যাচাই করতে আর বিদেশে নিরাপদে পৌঁছানো পর্যন্ত বাংলাদেশি কর্মীদের পাশে থাকতে আমরা এটা বানিয়েছি।',
    sections: [
      ['কেন বানিয়েছি', [
        'অনেক কর্মী দালালকে আইনি ফি-র চেয়ে অনেক বেশি টাকা দেন, আর দেশে যে বেতন বা কাজের কথা বলা হয়েছিল, বিদেশে গিয়ে তা বদলে যায়। সত্যিটা বোঝার আগেই টাকা চলে যায়।',
        'সত্যি কিনা প্রস্তাব, রশিদ আর চুক্তি পাশাপাশি রাখে, যাতে কর্মী তখনও প্রশ্ন করতে, টাকা দেওয়া থামাতে বা সাহায্য চাইতে পারেন।',
      ]],
      ['কী করে', [
        'অ্যাকাউন্ট ছাড়াই যে কেউ চাকরির মেসেজে প্রতারণার লক্ষণ যাচাই করতে পারেন, আর সরকারি BMET RAIMS রেজিস্ট্রির দৈনিক কপিতে রিক্রুটিং লাইসেন্স খুঁজতে পারেন।',
        'বিনামূল্যের অ্যাকাউন্টে কর্মী কাগজগুলো একটার সাথে আরেকটা মিলিয়ে দেখতে, যাত্রার প্রতিটি ধাপ অনুসরণ করতে, বিদেশে বেতনের হিসাব রাখতে, বিশেষজ্ঞকে প্রশ্ন করতে আর অভিযোগ জানাতে পারেন।',
      ]],
      ['আমরা কারা', [
        'বাংলাদেশে তৈরি একটি স্বাধীন প্রকল্প, প্রথমে GenHacks Open 2026 হ্যাকাথনের জন্য বানানো। আমরা কোনো সরকারি অফিস নই, আর BMET, কোনো মন্ত্রণালয় বা কোনো রিক্রুটিং এজেন্সির সাথে যুক্ত নই।',
        'কোড GitHub-এ সবার পড়ার জন্য খোলা।',
      ]],
      ['কীভাবে সিদ্ধান্ত হয়', [
        'প্রতিটি সিদ্ধান্ত নেয় নির্দিষ্ট, পরীক্ষিত নিয়ম। AI শুধু আপনি অনুমতি দিলে কাগজ বা মেসেজ পড়ে আর ব্যাখ্যা করে। যাচাই কতটা ঠিক কাজ করে, কোথায় ভুল করে, তাও আমরা প্রকাশ করি।',
      ]],
    ],
    links: { method: 'আমরা কীভাবে মাপি', terms: 'শর্ত ও গোপনীয়তা', github: 'GitHub-এ কোড', contact: 'GitHub-এ যোগাযোগ করুন' },
    help: 'এখনই সাহায্য দরকার? প্রবাসী হেল্পলাইন ১৬১৩৫-এ কল করুন।',
  },
};

const TERMS = {
  en: {
    title: 'Terms and privacy',
    description: `What you can expect from ShottiKina, and what happens to your information. Last updated ${UPDATED}.`,
    sections: [
      ['What ShottiKina is', [
        'A free information tool. It is not legal advice and not a government service. A check can be wrong: before you pay, confirm the agency and the fee with BMET or the helpline 16135.',
        'The demo accounts (Rahim, Karim, Fatema) hold invented data that anyone can see. Do not put real information in them.',
      ]],
      ['Without an account', [
        'Messages you check and licence numbers you look up are not saved. We only count how many checks are made.',
      ]],
      ['With an account, we keep', [
        'Your name, and the email and password or the mobile number you sign in with. The password is stored in a scrambled form that cannot be read back. A sign-in code sent by SMS is kept only in the server memory for 10 minutes, never in the database.',
        'What you add: documents and their details, evidence files, wages, complaints and questions.',
        'A record of important actions (for example, who opened or changed a case), to keep accounts safe and to investigate misuse.',
      ]],
      ['Who can see it', [
        'Only you. A person you invite sees only the country and the stage progress of that one journey, and you can stop it at any time.',
        'A caseworker sees a complaint only when it is assigned to them. A volunteer expert sees a question you ask, and the hidden-detail summary of your evidence only if you choose to share it. Administrators review reports about agencies.',
        'We do not sell your information and do not show advertising.',
      ]],
      ['Outside services, only when you choose', [
        'Google Gemini reads a document or screenshot only after you agree to it.',
        'Microsoft Azure reads Bangla answers aloud when you press the speaker. Phone numbers, emails and ID numbers are hidden first, and nothing is saved.',
        'Messages sent to our Telegram bot are checked and not kept.',
        'Sign-in codes are sent by SMS through textbee (from a phone run by the project) or Twilio. The app runs on Vercel, Render and Supabase.',
      ]],
      ['Your control', [
        'You can remove your files and stop sharing at any time.',
        'There is no button to delete an account yet. Ask us on GitHub, without posting personal details, and we will delete it by hand.',
      ]],
      ['Please use it fairly', [
        'Only upload documents that are yours, or that you have permission to share. Report an agency only for what really happened.',
      ]],
    ],
    links: { about: 'About us', contact: 'Contact us on GitHub' },
  },
  bn: {
    title: 'শর্ত ও গোপনীয়তা',
    description: `সত্যি কিনা থেকে আপনি কী আশা করতে পারেন, আর আপনার তথ্যের কী হয়। সর্বশেষ হালনাগাদ ${UPDATED}।`,
    sections: [
      ['সত্যি কিনা কী', [
        'একটি বিনামূল্যের তথ্য-সহায়ক। এটা আইনি পরামর্শ নয়, সরকারি সেবাও নয়। যাচাই ভুল হতে পারে: টাকা দেওয়ার আগে এজেন্সি আর ফি BMET বা ১৬১৩৫ হেল্পলাইনে নিশ্চিত করুন।',
        'ডেমো অ্যাকাউন্টগুলোতে (Rahim, Karim, Fatema) বানানো তথ্য আছে, যা সবাই দেখতে পারে। এগুলোতে আসল তথ্য দেবেন না।',
      ]],
      ['অ্যাকাউন্ট ছাড়া', [
        'আপনি যে মেসেজ যাচাই করেন বা যে লাইসেন্স নম্বর খোঁজেন, তা রাখা হয় না। শুধু কতবার যাচাই হলো, সেই সংখ্যা গোনা হয়।',
      ]],
      ['অ্যাকাউন্ট থাকলে আমরা রাখি', [
        'আপনার নাম, আর যে ইমেইল-পাসওয়ার্ড বা মোবাইল নম্বর দিয়ে সাইন ইন করেন। পাসওয়ার্ড এমনভাবে রাখা হয় যে কেউ তা আবার পড়তে পারে না। সাইন ইনের SMS কোড শুধু ১০ মিনিট সার্ভারের মেমোরিতে থাকে, ডেটাবেসে কখনো রাখা হয় না।',
        'আপনি যা যোগ করেন: কাগজ ও তার তথ্য, প্রমাণের ফাইল, বেতনের হিসাব, অভিযোগ আর প্রশ্ন।',
        'গুরুত্বপূর্ণ কাজের রেকর্ড (যেমন কে একটি অভিযোগ খুলল বা বদলাল), অ্যাকাউন্ট নিরাপদ রাখতে আর অপব্যবহার খুঁজে বের করতে।',
      ]],
      ['কে দেখতে পারে', [
        'শুধু আপনি। আপনি যাকে আমন্ত্রণ জানান, তিনি শুধু ওই একটি যাত্রার দেশ আর ধাপের অগ্রগতি দেখেন, আর আপনি যেকোনো সময় তা বন্ধ করতে পারেন।',
        'কোনো অভিযোগ যে কেসওয়ার্কারকে দেওয়া হয়, শুধু তিনিই তা দেখেন। স্বেচ্ছাসেবী বিশেষজ্ঞ আপনার প্রশ্ন দেখেন, আর প্রমাণের সারাংশ (ব্যক্তিগত তথ্য লুকানো) দেখেন শুধু আপনি শেয়ার করলে। এজেন্সি নিয়ে রিপোর্ট প্রশাসকরা যাচাই করেন।',
        'আমরা আপনার তথ্য বিক্রি করি না, বিজ্ঞাপনও দেখাই না।',
      ]],
      ['বাইরের সেবা, শুধু আপনি চাইলে', [
        'Google Gemini কোনো কাগজ বা স্ক্রিনশট পড়ে শুধু আপনি রাজি হলে।',
        'স্পিকার চাপলে Microsoft Azure বাংলা উত্তর পড়ে শোনায়। আগে ফোন নম্বর, ইমেইল আর আইডি নম্বর লুকানো হয়, আর কিছুই রাখা হয় না।',
        'আমাদের Telegram বটে পাঠানো মেসেজ যাচাই করা হয়, রাখা হয় না।',
        'সাইন ইনের কোড SMS-এ পাঠানো হয় textbee (প্রকল্পের একটি ফোন থেকে) বা Twilio দিয়ে। অ্যাপটি Vercel, Render আর Supabase-এ চলে।',
      ]],
      ['আপনার নিয়ন্ত্রণ', [
        'আপনি যেকোনো সময় নিজের ফাইল মুছতে আর শেয়ার বন্ধ করতে পারেন।',
        'অ্যাকাউন্ট মোছার বোতাম এখনও নেই। GitHub-এ আমাদের জানান (ব্যক্তিগত তথ্য না লিখে), আমরা হাতে মুছে দেব।',
      ]],
      ['ন্যায্যভাবে ব্যবহার করুন', [
        'শুধু নিজের কাগজ, বা যা শেয়ার করার অনুমতি আছে তা-ই আপলোড করুন। এজেন্সির বিরুদ্ধে শুধু যা সত্যিই ঘটেছে তা-ই রিপোর্ট করুন।',
      ]],
    ],
    links: { about: 'আমাদের সম্পর্কে', contact: 'GitHub-এ যোগাযোগ করুন' },
  },
};

function Sections({ sections }) {
  return sections.map(([title, paragraphs]) => (
    <Card key={title}>
      <CardHeader><CardTitle role="heading" aria-level={2}>{title}</CardTitle></CardHeader>
      <CardContent className="space-y-2 text-sm leading-relaxed">{paragraphs.map(text => <p key={text}>{text}</p>)}</CardContent>
    </Card>
  ));
}

const linkClass = 'inline-flex min-h-6 items-center underline underline-offset-4';

export function AboutPage() {
  const { lang } = useI18n();
  const page = ABOUT[lang] ?? ABOUT.en;
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <PageHeader title={page.title} description={page.description} />
      <Sections sections={page.sections} />
      <p className="text-sm font-medium">{page.help}</p>
      <p className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
        <Link className={linkClass} to="/method">{page.links.method}</Link>
        <Link className={linkClass} to="/terms">{page.links.terms}</Link>
        <a className={linkClass} href={REPO} target="_blank" rel="noreferrer">{page.links.github}</a>
        <a className={linkClass} href={ISSUES} target="_blank" rel="noreferrer">{page.links.contact}</a>
      </p>
    </div>
  );
}

export function TermsPage() {
  const { lang } = useI18n();
  const page = TERMS[lang] ?? TERMS.en;
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <PageHeader title={page.title} description={page.description} />
      <Sections sections={page.sections} />
      <p className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
        <Link className={linkClass} to="/about">{page.links.about}</Link>
        <a className={linkClass} href={ISSUES} target="_blank" rel="noreferrer">{page.links.contact}</a>
      </p>
    </div>
  );
}
