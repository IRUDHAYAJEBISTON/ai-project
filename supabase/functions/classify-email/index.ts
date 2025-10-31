import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { subject, emailBody } = await req.json();
    
    if (!subject || !emailBody) {
      return new Response(
        JSON.stringify({ error: 'Subject and email body are required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      console.error("LOVABLE_API_KEY not configured");
      return new Response(
        JSON.stringify({ error: "AI service not configured" }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Get auth token from request
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Create Supabase client to verify user and save result
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: authHeader } } }
    );

    // Verify user
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) {
      console.error("User verification error:", userError);
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log("Classifying email for user:", user.id);
    console.log("Subject:", subject);
    console.log("Email body length:", emailBody.length);

    // Call Lovable AI for spam classification
    const aiResponse = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${LOVABLE_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash-lite', // Fast classification model
        messages: [
          {
            role: 'system',
            content: `You are an expert email spam classifier. Analyze the email and respond with ONLY a JSON object in this exact format:
{
  "classification": "SPAM" or "HAM",
  "confidence": 0.95,
  "reasoning": "Brief explanation"
}

SPAM indicators include: suspicious links, urgency tactics, requests for personal info, poor grammar, too-good-to-be-true offers.
HAM indicators include: legitimate business communication, personal correspondence, expected notifications.`
          },
          {
            role: 'user',
            content: `Classify this email:

SUBJECT: ${subject}

BODY: ${emailBody}`
          }
        ],
      }),
    });

    if (!aiResponse.ok) {
      const errorText = await aiResponse.text();
      console.error("AI Gateway error:", aiResponse.status, errorText);
      
      if (aiResponse.status === 429) {
        return new Response(
          JSON.stringify({ error: "Rate limit exceeded. Please try again later." }),
          { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      if (aiResponse.status === 402) {
        return new Response(
          JSON.stringify({ error: "AI credits depleted. Please add credits to continue." }),
          { status: 402, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      
      return new Response(
        JSON.stringify({ error: "AI classification failed" }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const aiData = await aiResponse.json();
    console.log("AI Response:", JSON.stringify(aiData));

    // Parse the AI response
    const aiContent = aiData.choices[0].message.content;
    let classification, confidence, reasoning;

    try {
      // Try to parse as JSON
      const parsed = JSON.parse(aiContent);
      classification = parsed.classification;
      confidence = parsed.confidence;
      reasoning = parsed.reasoning;
    } catch (e) {
      // Fallback: extract classification from text
      console.log("Failed to parse JSON, using text extraction");
      const upperContent = aiContent.toUpperCase();
      if (upperContent.includes('SPAM')) {
        classification = 'SPAM';
        confidence = 0.85;
      } else {
        classification = 'HAM';
        confidence = 0.85;
      }
      reasoning = aiContent;
    }

    // Validate classification
    if (classification !== 'SPAM' && classification !== 'HAM') {
      classification = 'HAM'; // Default to HAM if unclear
      confidence = 0.5;
    }

    console.log("Final classification:", classification, "confidence:", confidence);

    // Save to database
    const emailBodySnippet = emailBody.substring(0, 50);
    const { error: insertError } = await supabase
      .from('classification_history')
      .insert({
        user_id: user.id,
        subject,
        email_body_snippet: emailBodySnippet,
        classification,
        confidence: confidence || 0.85,
      });

    if (insertError) {
      console.error("Database insert error:", insertError);
      return new Response(
        JSON.stringify({ error: "Failed to save classification" }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    return new Response(
      JSON.stringify({
        classification,
        confidence: confidence || 0.85,
        reasoning: reasoning || "Email classified successfully"
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error("Classification error:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error occurred";
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
