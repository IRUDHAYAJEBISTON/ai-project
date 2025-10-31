import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Shield, BarChart3, LogOut, Loader2 } from "lucide-react";

const Classifier = () => {
  const navigate = useNavigate();
  const [subject, setSubject] = useState("");
  const [emailBody, setEmailBody] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{
    classification: string;
    confidence: number;
    reasoning: string;
  } | null>(null);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate("/auth");
  };

  const analyzeEmail = async () => {
    if (!subject.trim() || !emailBody.trim()) {
      toast.error("Please enter both subject and email body");
      return;
    }

    setLoading(true);
    setResult(null);

    try {
      const { data, error } = await supabase.functions.invoke('classify-email', {
        body: { subject, emailBody }
      });

      if (error) throw error;

      setResult(data);
      toast.success("Email analyzed successfully!");
    } catch (error: any) {
      console.error("Classification error:", error);
      if (error.message?.includes('429')) {
        toast.error("Rate limit exceeded. Please try again later.");
      } else if (error.message?.includes('402')) {
        toast.error("AI credits depleted. Please add credits to continue.");
      } else {
        toast.error(error.message || "Failed to analyze email");
      }
    } finally {
      setLoading(false);
    }
  };

  const isSpam = result?.classification === 'SPAM';

  return (
    <div className="min-h-screen bg-background p-4 md:p-8">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Shield className="w-8 h-8 text-primary" />
            <h1 className="text-3xl md:text-4xl font-bold text-foreground">
              Email Spam Classifier
            </h1>
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={() => navigate("/dashboard")}
            >
              <BarChart3 className="w-4 h-4 mr-2" />
              Analytics
            </Button>
            <Button
              variant="ghost"
              onClick={handleLogout}
            >
              <LogOut className="w-4 h-4 mr-2" />
              Logout
            </Button>
          </div>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          {/* Input Section */}
          <Card className="p-6 space-y-6">
            <div>
              <h2 className="text-xl font-semibold mb-4 text-foreground">
                Email Details
              </h2>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="subject">Subject Line</Label>
                  <Input
                    id="subject"
                    placeholder="Enter email subject..."
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    className="text-base"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="body">Email Body</Label>
                  <Textarea
                    id="body"
                    placeholder="Paste email content here..."
                    value={emailBody}
                    onChange={(e) => setEmailBody(e.target.value)}
                    className="min-h-[300px] text-base"
                  />
                </div>
              </div>
            </div>

            <Button
              onClick={analyzeEmail}
              disabled={loading || !subject.trim() || !emailBody.trim()}
              className="w-full"
              size="lg"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Analyzing...
                </>
              ) : (
                <>
                  <Shield className="w-4 h-4 mr-2" />
                  Analyze Email
                </>
              )}
            </Button>
          </Card>

          {/* Result Section */}
          <Card className="p-6">
            <h2 className="text-xl font-semibold mb-4 text-foreground">
              Classification Result
            </h2>
            
            {!result && !loading && (
              <div className="flex items-center justify-center h-[400px] text-muted-foreground">
                Enter email details and click "Analyze Email" to see results
              </div>
            )}

            {loading && (
              <div className="flex flex-col items-center justify-center h-[400px] space-y-4">
                <Loader2 className="w-12 h-12 animate-spin text-primary" />
                <p className="text-muted-foreground">Analyzing email...</p>
              </div>
            )}

            {result && (
              <div className="space-y-6">
                {/* Classification Badge */}
                <div className="flex flex-col items-center p-8 rounded-lg border-2"
                     style={{
                       backgroundColor: isSpam ? 'hsl(0 84% 60% / 0.1)' : 'hsl(142 76% 36% / 0.1)',
                       borderColor: isSpam ? 'hsl(0 84% 60%)' : 'hsl(142 76% 36%)'
                     }}>
                  <div className="text-6xl font-bold mb-2"
                       style={{ color: isSpam ? 'hsl(0 84% 60%)' : 'hsl(142 76% 36%)' }}>
                    {result.classification}
                  </div>
                  <div className="text-sm text-muted-foreground">
                    {isSpam ? 'This email appears to be spam' : 'This email appears to be legitimate'}
                  </div>
                </div>

                {/* Confidence Score */}
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Confidence</span>
                    <span className="font-semibold text-foreground">
                      {(result.confidence * 100).toFixed(1)}%
                    </span>
                  </div>
                  <div className="h-2 bg-muted rounded-full overflow-hidden">
                    <div
                      className="h-full transition-all duration-500"
                      style={{
                        width: `${result.confidence * 100}%`,
                        backgroundColor: isSpam ? 'hsl(0 84% 60%)' : 'hsl(142 76% 36%)'
                      }}
                    />
                  </div>
                </div>

                {/* Reasoning */}
                {result.reasoning && (
                  <div className="p-4 bg-card rounded-lg border">
                    <h3 className="text-sm font-semibold mb-2 text-foreground">
                      Analysis
                    </h3>
                    <p className="text-sm text-muted-foreground leading-relaxed">
                      {result.reasoning}
                    </p>
                  </div>
                )}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
};

export default Classifier;
