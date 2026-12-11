declare module "arabic-reshaper" {
  const ArabicReshaper: {
    convertArabic: (text: string, options?: Record<string, unknown>) => string;
    convertArabicInPlace?: (text: string, options?: Record<string, unknown>) => void;
  };
  export default ArabicReshaper;
}
