# Lira — Voice Agent Integration Plan

The current build ships Lira as a **UI shell**: the floating "Talk to Lira" button, modal,
mic-tap animation, and quick-action shortcuts are all live on every page. What's **not** wired
yet is the actual voice brain (speech-to-text → LLM reasoning → text-to-speech). This doc is the
handoff spec for that phase.

---

## Where to plug in

All the integration points live in **`components/LiraWidget.tsx`**:

```tsx
const handleMicTap = () => {
  setListening(true)
  // <-- Replace this block with real audio capture + STT + LLM + TTS
  setTimeout(() => setListening(false), 1600)
}
```

---

## Recommended Architecture (per original project brief)

| Component | Recommendation |
|---|---|
| Speech-to-Text | Deepgram or AssemblyAI (low-latency streaming) |
| LLM Brain | Claude (via Anthropic API) — function-calling against the catalog |
| Text-to-Speech | ElevenLabs or Cartesia |
| Orchestration | VAPI.ai (managed) or a custom WebSocket server |

## What Lira Needs to Do (from project scope)

1. **Mattress recommendation** — ask bed size, medical condition, firmness preference,
   budget → query `lib/catalog-store.ts` (`getAllProducts`) filtered by `medical_tags`,
   `firmness`, variant `selling_price`, and `size_label` → return top 2-3 matches.
2. **Delivery availability check** — extract a pincode from speech → call
   `lib/delivery.ts` (`checkDeliveryByPincode`) → speak back the result.
3. **Order status check** — ask for order ID or phone → call
   `GET /api/orders/lookup?order_id=` or `?phone=` → speak back status.
4. **FAQs** — each product's `faq_block` (from the catalog) plus the general FAQ page
   content should be embedded into a small knowledge base (vector DB, e.g. Pinecone) so
   Lira can answer without hallucinating.
5. **Lead capture** — when a user shows buying intent but doesn't complete checkout,
   capture name + phone + product interest and push to a CRM (HubSpot/Sheets webhook) —
   not yet built; needs a CRM connector decision from the client.

## Data Lira Can Already Query (no new backend work needed)

- `GET /api/catalog` — full product list
- `GET /api/delivery-check?pincode=XXXXXX` — delivery availability
- `GET /api/orders/lookup?order_id=XXXX` or `?phone=XXXX` — order status

These three endpoints are enough to wire a function-calling LLM brain for recommendation,
delivery check, and order status **without any backend changes** — Lira's brain just needs
to call them as tools.

## Suggested Next Step

A 1-2 week sprint to:
1. Stand up a WebSocket voice session (VAPI.ai or custom) wired to the 3 API endpoints above as tools.
2. Add a `faq_block` → vector DB ingestion script for RAG-based FAQ answering.
3. Replace the `handleMicTap` placeholder in `LiraWidget.tsx` with real audio capture + the above pipeline.
4. Add bilingual (English/Hindi) STT/TTS per original scope.
