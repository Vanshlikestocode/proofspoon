import type { Pack } from "@/engine/types";
export const SAMPLES: { id: string; title: string; note: string; pack: Pack }[] = [
  { id: "granola", title: "Granola", note: "Allergen faults", pack: { foodName: "Maple and pecan granola", largestFaceCm2: 143 } },
  { id: "houmous", title: "Beetroot dip", note: "Small type, wrong date wording", pack: { foodName: "Chickpea and beetroot dip", largestFaceCm2: 143 } },
  { id: "oatcakes", title: "Oatcakes", note: "No planted faults", pack: { foodName: "Cheddar cheese oatcakes", largestFaceCm2: 143 } },
];
