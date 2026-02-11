import { GoogleGenerativeAI } from "@google/generative-ai";
import { SalesPerson, ProductDef } from '../types';
import { PRODUCT_CATALOG } from '../constants';

const apiKey = import.meta.env.VITE_GEMINI_API_KEY;
const ai = apiKey ? new GoogleGenerativeAI(apiKey) : null;

export const generateSalesAdvice = async (
  salesPerson: SalesPerson,
  gap: number
): Promise<string> => {
  if (!ai || !apiKey) {
    return "API Key not configured. Unable to generate AI advice.";
  }

  const catalogSummary = PRODUCT_CATALOG.map(p => 
    `- ${p.tier} ${p.commodity}: Avg Rp ${p.avgPrice.toLocaleString('id-ID')}`
  ).join('\n');

  const prompt = `
    You are a Sales Manager Assistant for a Furniture Dining Department.
    
    Data Context:
    - Salesperson: ${salesPerson.name}
    - Target: Rp ${salesPerson.target.toLocaleString('id-ID')}
    - Achieved: Rp ${salesPerson.achieved.toLocaleString('id-ID')}
    - GAP (Shortage): Rp ${gap.toLocaleString('id-ID')}
    
    Product Catalog (Commodities & Tiers):
    ${catalogSummary}

    Task:
    Provide a short, motivating, and strategic paragraph (in Indonesian) on how ${salesPerson.name} can close this gap. 
    Suggest a specific mix of products to sell (e.g., "Focus on selling 2 High Tables and 5 Core Chairs").
    Keep it under 100 words. Be direct and actionable.
  `;

  try {
    const model = ai.getGenerativeModel({ model: 'gemini-pro' });
    const result = await model.generateContent(prompt);
    const response = await result.response;
    return response.text() || "Tidak ada saran tersedia saat ini.";
  } catch (error) {
    console.error("Gemini API Error:", error);
    return "Maaf, terjadi kesalahan saat menganalisis data.";
  }
};
