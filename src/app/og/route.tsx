import { ImageResponse } from "next/og";

export const runtime = "edge";

export async function GET(request: Request) {
  // Fonts live in /public — fetch them from this deployment's own origin.
  const origin = new URL(request.url).origin;
  const [interBold, interMedium] = await Promise.all([
    fetch(`${origin}/fonts/Inter-Bold.ttf`).then((r) => r.arrayBuffer()),
    fetch(`${origin}/fonts/Inter-Medium.ttf`).then((r) => r.arrayBuffer()),
  ]);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          background: "linear-gradient(135deg, #0F172A 0%, #1E293B 100%)",
          padding: "0 96px",
          position: "relative",
        }}
      >
        {/* decorative glows */}
        <div
          style={{
            position: "absolute",
            top: -140,
            right: -140,
            width: 520,
            height: 520,
            borderRadius: "50%",
            background: "#2563EB",
            opacity: 0.12,
          }}
        />
        <div
          style={{
            position: "absolute",
            bottom: -160,
            left: -120,
            width: 400,
            height: 400,
            borderRadius: "50%",
            background: "#3B82F6",
            opacity: 0.08,
          }}
        />

        {/* icon: blue rounded square + white bars + trend line */}
        <div
          style={{
            width: 190,
            height: 190,
            borderRadius: 42,
            background: "linear-gradient(135deg, #2563EB 0%, #3B82F6 100%)",
            position: "relative",
            display: "flex",
            marginRight: 56,
            flexShrink: 0,
          }}
        >
          <div
            style={{
              position: "absolute",
              left: 34,
              top: 108,
              width: 122,
              height: 6,
              borderRadius: 3,
              background: "#ffffff",
              opacity: 0.9,
              transform: "rotate(-24deg)",
              transformOrigin: "left center",
            }}
          />
          <div style={{ position: "absolute", left: 42, top: 101, width: 25, height: 39, borderRadius: 7, background: "#ffffff" }} />
          <div style={{ position: "absolute", left: 77, top: 78, width: 25, height: 62, borderRadius: 7, background: "#ffffff" }} />
          <div style={{ position: "absolute", left: 112, top: 56, width: 25, height: 84, borderRadius: 7, background: "#ffffff" }} />
        </div>

        <div style={{ display: "flex", flexDirection: "column" }}>
          <div
            style={{
              display: "flex",
              fontFamily: "Inter",
              fontWeight: 700,
              fontSize: 96,
              letterSpacing: -2,
              lineHeight: 1.05,
            }}
          >
            <span style={{ color: "#ffffff" }}>Agency</span>
            <span style={{ color: "#3B82F6" }}> Reports</span>
          </div>
          <div
            style={{
              display: "flex",
              fontFamily: "Inter",
              fontWeight: 500,
              fontSize: 38,
              color: "#94A3B8",
              marginTop: 18,
            }}
          >
            Automated client reporting for agencies
          </div>
          <div
            style={{
              display: "flex",
              fontFamily: "Inter",
              fontWeight: 500,
              fontSize: 26,
              color: "#64748B",
              marginTop: 14,
            }}
          >
            Meta Ads · GA4 · Facebook · Instagram
          </div>
          <div
            style={{
              display: "flex",
              width: 120,
              height: 6,
              borderRadius: 3,
              background: "linear-gradient(90deg, #2563EB, #3B82F6)",
              marginTop: 34,
            }}
          />
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      fonts: [
        {
          name: "Inter",
          data: interBold,
          weight: 700,
          style: "normal",
        },
        {
          name: "Inter",
          data: interMedium,
          weight: 500,
          style: "normal",
        },
      ],
    }
  );
}
