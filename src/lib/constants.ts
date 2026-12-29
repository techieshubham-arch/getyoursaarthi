export const HOSTELS_BY_GENDER = {
  MALE: ["Neelkanth", "Panchachuli", "Shiwalik 1", "Shiwalik 2"],
  FEMALE: ["NandaDevi", "Dunagiri", "Maple"],
} as const;

export const ALL_HOSTELS = [
  ...HOSTELS_BY_GENDER.MALE,
  ...HOSTELS_BY_GENDER.FEMALE,
] as const;

export const REPORT_REASONS = [
  "Fake or misleading profile",
  "Harassment or inappropriate behaviour",
  "Sharing contact details without consent",
  "Spam or repeated unwanted requests",
  "Wrong gender or hostel group",
  "Other",
] as const;
