
import { GoogleGenAI, Type } from "@google/genai";

const API_KEY = process.env.API_KEY || "";

export const analyzeXray = async (base64Image: string, patientName: string) => {
  const ai = new GoogleGenAI({ apiKey: API_KEY });
  
  const prompt = `Analyze this image as a medical professional. 
  Step 1: Determine if this is a chest X-ray. If it is NOT a chest X-ray, return diagnosis 'INVALID'.
  Step 2: If it IS a chest X-ray, check for signs of pneumonia (opacities, consolidations, infiltrates).
  Step 3: Provide a detailed clinical analysis, including diagnosis (NORMAL or PNEUMONIA), confidence percentage, specific findings, and recommendations.
  Step 4: If PNEUMONIA is detected, identify 1-3 specific coordinate regions (x, y percentages from top-left, and a radius) where the consolidation is most visible to simulate a Grad-CAM visualization.
  
  Return the result in JSON format only.`;

  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: {
      parts: [
        { inlineData: { mimeType: 'image/jpeg', data: base64Image.split(',')[1] } },
        { text: prompt }
      ]
    },
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          diagnosis: { type: Type.STRING, enum: ['NORMAL', 'PNEUMONIA', 'INVALID'] },
          confidence: { type: Type.NUMBER },
          description: { type: Type.STRING },
          findings: { type: Type.STRING },
          recommendations: {
            type: Type.ARRAY,
            items: { type: Type.STRING }
          },
          affectedRegions: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                x: { type: Type.NUMBER, description: "X percentage from 0-100" },
                y: { type: Type.NUMBER, description: "Y percentage from 0-100" },
                radius: { type: Type.NUMBER, description: "Radius percentage from 0-100" },
                intensity: { type: Type.NUMBER, description: "Intensity from 0-1" }
              }
            }
          }
        },
        required: ["diagnosis", "confidence", "description", "findings", "recommendations"]
      }
    }
  });

  const result = JSON.parse(response.text || "{}");
  return {
    ...result,
    id: crypto.randomUUID(),
    patientName,
    date: new Date().toLocaleString(),
    originalImage: base64Image
  };
};
