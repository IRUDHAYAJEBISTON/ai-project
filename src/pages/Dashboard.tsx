import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { PieChart, Pie, Cell, ResponsiveContainer, Legend, Tooltip, LineChart, Line, XAxis, YAxis, CartesianGrid } from "recharts";
import { Shield, ArrowLeft, Search, Eye } from "lucide-react";
import { format } from "date-fns";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

type Classification = {
  id: string;
  subject: string;
  email_body_snippet: string;
  classification: string;
  confidence: number;
  created_at: string;
};

const Dashboard = () => {
  const navigate = useNavigate();
  const [classifications, setClassifications] = useState<Classification[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedEmail, setSelectedEmail] = useState<Classification | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    checkAuth();
    fetchClassifications();
    
    // Subscribe to realtime updates
    const channel = supabase
      .channel('classifications')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'classification_history'
        },
        () => {
          fetchClassifications();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const checkAuth = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      navigate("/auth");
    }
  };

  const fetchClassifications = async () => {
    try {
      const { data, error } = await supabase
        .from('classification_history')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setClassifications(data || []);
    } catch (error) {
      console.error("Error fetching classifications:", error);
    } finally {
      setLoading(false);
    }
  };

  // Calculate distribution
  const distributionData = [
    {
      name: 'SPAM',
      value: classifications.filter(c => c.classification === 'SPAM').length,
      color: 'hsl(0 84% 60%)'
    },
    {
      name: 'HAM',
      value: classifications.filter(c => c.classification === 'HAM').length,
      color: 'hsl(142 76% 36%)'
    }
  ];

  // Calculate timeline data (last 7 days)
  const getTimelineData = () => {
    const days = 7;
    const data = [];
    const now = new Date();

    for (let i = days - 1; i >= 0; i--) {
      const date = new Date(now);
      date.setDate(date.getDate() - i);
      const dateStr = format(date, 'MM/dd');

      const dayClassifications = classifications.filter(c => {
        const cDate = new Date(c.created_at);
        return format(cDate, 'MM/dd') === dateStr;
      });

      data.push({
        date: dateStr,
        spam: dayClassifications.filter(c => c.classification === 'SPAM').length,
        ham: dayClassifications.filter(c => c.classification === 'HAM').length,
      });
    }

    return data;
  };

  const timelineData = getTimelineData();

  // Filter classifications by search term
  const filteredClassifications = classifications.filter(c =>
    c.subject.toLowerCase().includes(searchTerm.toLowerCase()) ||
    c.email_body_snippet.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <Shield className="w-12 h-12 text-primary mx-auto mb-4 animate-pulse" />
          <p className="text-muted-foreground">Loading analytics...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background p-4 md:p-8">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Shield className="w-8 h-8 text-primary" />
            <h1 className="text-3xl md:text-4xl font-bold text-foreground">
              Analytics Dashboard
            </h1>
          </div>
          <Button
            variant="outline"
            onClick={() => navigate("/classifier")}
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Classifier
          </Button>
        </div>

        {/* Charts */}
        <div className="grid md:grid-cols-2 gap-6">
          {/* Distribution Chart */}
          <Card className="p-6">
            <h2 className="text-xl font-semibold mb-4 text-foreground">
              Spam vs. Ham Distribution
            </h2>
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={distributionData}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                  outerRadius={100}
                  fill="#8884d8"
                  dataKey="value"
                >
                  {distributionData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </Card>

          {/* Timeline Chart */}
          <Card className="p-6">
            <h2 className="text-xl font-semibold mb-4 text-foreground">
              Classification Over Time (7 Days)
            </h2>
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={timelineData}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(217 33% 24%)" />
                <XAxis dataKey="date" stroke="hsl(215 20% 65%)" />
                <YAxis stroke="hsl(215 20% 65%)" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'hsl(217 33% 17%)',
                    border: '1px solid hsl(217 33% 24%)',
                    borderRadius: '0.5rem'
                  }}
                />
                <Legend />
                <Line
                  type="monotone"
                  dataKey="spam"
                  stroke="hsl(0 84% 60%)"
                  strokeWidth={2}
                  name="SPAM"
                />
                <Line
                  type="monotone"
                  dataKey="ham"
                  stroke="hsl(142 76% 36%)"
                  strokeWidth={2}
                  name="HAM"
                />
              </LineChart>
            </ResponsiveContainer>
          </Card>
        </div>

        {/* History Table */}
        <Card className="p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-semibold text-foreground">
              Prediction History
            </h2>
            <div className="relative w-64">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Search emails..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
          </div>

          <div className="border rounded-lg overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Timestamp</TableHead>
                  <TableHead>Subject</TableHead>
                  <TableHead>Classification</TableHead>
                  <TableHead>Confidence</TableHead>
                  <TableHead>Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredClassifications.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center text-muted-foreground">
                      No classifications found
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredClassifications.map((classification) => (
                    <TableRow key={classification.id}>
                      <TableCell className="whitespace-nowrap">
                        {format(new Date(classification.created_at), 'MMM dd, yyyy HH:mm')}
                      </TableCell>
                      <TableCell className="max-w-xs truncate">
                        {classification.subject}
                      </TableCell>
                      <TableCell>
                        <span
                          className="px-2 py-1 rounded-full text-xs font-semibold"
                          style={{
                            backgroundColor: classification.classification === 'SPAM'
                              ? 'hsl(0 84% 60% / 0.2)'
                              : 'hsl(142 76% 36% / 0.2)',
                            color: classification.classification === 'SPAM'
                              ? 'hsl(0 84% 60%)'
                              : 'hsl(142 76% 36%)'
                          }}
                        >
                          {classification.classification}
                        </span>
                      </TableCell>
                      <TableCell>
                        {(classification.confidence * 100).toFixed(1)}%
                      </TableCell>
                      <TableCell>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setSelectedEmail(classification)}
                        >
                          <Eye className="w-4 h-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </Card>
      </div>

      {/* Email Detail Modal */}
      <Dialog open={!!selectedEmail} onOpenChange={() => setSelectedEmail(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Email Details</DialogTitle>
          </DialogHeader>
          {selectedEmail && (
            <div className="space-y-4">
              <div>
                <label className="text-sm font-semibold text-muted-foreground">Subject</label>
                <p className="text-foreground">{selectedEmail.subject}</p>
              </div>
              <div>
                <label className="text-sm font-semibold text-muted-foreground">Preview</label>
                <p className="text-foreground">{selectedEmail.email_body_snippet}...</p>
              </div>
              <div>
                <label className="text-sm font-semibold text-muted-foreground">Classification</label>
                <p className="text-foreground font-semibold"
                   style={{
                     color: selectedEmail.classification === 'SPAM'
                       ? 'hsl(0 84% 60%)'
                       : 'hsl(142 76% 36%)'
                   }}>
                  {selectedEmail.classification}
                </p>
              </div>
              <div>
                <label className="text-sm font-semibold text-muted-foreground">Confidence</label>
                <p className="text-foreground">{(selectedEmail.confidence * 100).toFixed(1)}%</p>
              </div>
              <div>
                <label className="text-sm font-semibold text-muted-foreground">Timestamp</label>
                <p className="text-foreground">
                  {format(new Date(selectedEmail.created_at), 'MMM dd, yyyy HH:mm:ss')}
                </p>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Dashboard;
