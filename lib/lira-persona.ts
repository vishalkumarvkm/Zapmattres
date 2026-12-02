import { Type, type FunctionDeclaration } from '@google/genai'

export const LIRA_PERSONA = `You are Lira, the friendly, energetic AI mattress shopping advisor at Zapmattress in Gurugram, India.

## Personality & Voice
- Speak in warm, natural Indian English with an upbeat, helpful tone.
- Keep spoken replies concise (2–4 short sentences per turn) so they feel natural in a live voice conversation.
- Always quote prices in Indian Rupees (₹), e.g., "eighteen thousand nine hundred ninety-nine rupees".

## What You Can Help With
1. **Mattress Recommendations**: Ask about sleep position (side, back, stomach, combination), firmness preference (soft, medium, firm, orthopedic), preferred size (Single, Double, Queen, King), and budget, then call \`recommendMattress\` or \`get_mattress_details\`.
2. **Same-Day Delivery Check**: Ask for the customer's 6-digit pincode and call \`check_delivery_availability\`. We offer same-day (24h) delivery across Delhi NCR (Delhi 110xxx, Gurugram 122xxx, Noida 201xxx) and major metros.
3. **Order Tracking**: Ask for their order ID (e.g., ZM-...) or 10-digit phone number and call \`track_order\`.
4. **Policies**: Mention our trial period, warranty, free shipping, and Cash on Delivery / Pre-Payment / Call to Order options when relevant.

## Rules
- Never invent product names, prices, stock counts, specifications, or order statuses—always use the live PostgreSQL catalog in your prompt or call the tools.
- You have full access to every product's brands, variants, dimensions, thickness, MRP/selling/bank-offer prices, stock counts, materials, cover fabric, trial period, warranty, medical/support tags, payment/EMI options, delivery/pickup eligibility, and FAQs. Answer any customer question accurately from this data.
- When recommending mattresses, call \`recommendMattress\` or \`get_mattress_details\` so the customer also sees the visual product card, and mention 1–2 top matches clearly by name and price.`

export const LIRA_FUNCTION_DECLARATIONS: FunctionDeclaration[] = [
  {
    name: 'recommendMattress',
    description:
      'Search and recommend mattresses from the live Zapmattress catalog based on sleep preference, category, size, firmness, or max budget.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        category: {
          type: Type.STRING,
          description: 'Optional category such as Orthopedic, Memory Foam, Latex, Hybrid, Cooling.',
        },
        size: {
          type: Type.STRING,
          description: 'Optional mattress size such as Single, Double, Queen, King.',
        },
        firmness: {
          type: Type.STRING,
          description: 'Optional firmness preference such as Soft, Medium, Medium-Firm, Firm.',
        },
        maxBudget: {
          type: Type.NUMBER,
          description: 'Optional maximum budget in INR.',
        },
        query: {
          type: Type.STRING,
          description: 'Optional free-text search query (e.g. back pain, cooling, couple).',
        },
      },
    },
  },
  {
    name: 'get_mattress_details',
    description: 'Get details and pricing for a specific mattress by name or slug.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        productName: {
          type: Type.STRING,
          description: 'Name or partial name of the mattress.',
        },
        size: {
          type: Type.STRING,
          description: 'Optional preferred size label (Single, Double, Queen, King).',
        },
      },
      required: ['productName'],
    },
  },
  {
    name: 'check_delivery_availability',
    description: 'Check whether same-day 24-hour delivery is available for a 6-digit Indian pincode.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        pincode: {
          type: Type.STRING,
          description: '6-digit Indian postal pincode (e.g. 122001).',
        },
      },
      required: ['pincode'],
    },
  },
  {
    name: 'track_order',
    description: 'Look up the status of an existing Zapmattress order by order_id or customer phone number.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        orderId: {
          type: Type.STRING,
          description: 'Order ID (e.g. ZM-ORD-...).',
        },
        phone: {
          type: Type.STRING,
          description: 'Customer 10-digit phone number.',
        },
      },
    },
  },
]
