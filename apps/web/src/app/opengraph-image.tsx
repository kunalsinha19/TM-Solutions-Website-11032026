import { ImageResponse } from "next/og";

export const alt = "Tara Maa Solutions — Complete Post Printing & Finishing Solutions";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: 90,
          background: "#0f1f42",
          color: "white",
        }}
      >
        <div style={{ fontSize: 92, fontWeight: 700 }}>Tara Maa Solutions</div>
        <div style={{ marginTop: 28, fontSize: 42, color: "#e3c777" }}>
          Complete Post Printing & Finishing Solutions
        </div>
        <div style={{ marginTop: 60, fontSize: 30, color: "#cbd5e1" }}>www.tmsolutionsindia.com</div>
      </div>
    ),
    size
  );
}
