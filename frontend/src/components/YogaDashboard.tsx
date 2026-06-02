import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { PlayCircle, PauseCircle, AlertCircle } from 'lucide-react';
import { toast } from 'sonner';

// Backend API configuration
const API_BASE_URL = 'http://localhost:5000'; // Update with your Flask backend URL
const POLLING_INTERVAL = 500; // Poll every 500ms

interface YogaState {
  pose: string;
  score: number;
  streak: number;
  feedback: string[];
  lang: string;
}

interface LanguageOption {
  code: string;
  name: string;
  emoji: string;
}

const LANGUAGES: LanguageOption[] = [
  { code: 'en', name: 'English', emoji: '🇬🇧' },
  { code: 'hi', name: 'हिंदी', emoji: '🇮🇳' },
  { code: 'mr', name: 'मराठी', emoji: '🇮🇳' },
];

export default function YogaDashboard() {
  const [state, setState] = useState<YogaState>({
    pose: 'Waiting...',
    score: 0,
    streak: 0,
    feedback: [],
    lang: 'en',
  });
  const [isPaused, setIsPaused] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Polling mechanism to fetch state from backend
  useEffect(() => {
    const fetchState = async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/api/state`);
        if (!response.ok) {
          throw new Error('Failed to fetch state');
        }
        const data: YogaState = await response.json();
        setState(data);
        setError(null);
        setIsLoading(false);
      } catch (err) {
        setError('Unable to connect to backend');
        setIsLoading(false);
        console.error('State fetch error:', err);
      }
    };

    // Initial fetch
    fetchState();

    // Set up polling interval
    const intervalId = setInterval(fetchState, POLLING_INTERVAL);

    // Cleanup on unmount
    return () => clearInterval(intervalId);
  }, []);

  // Handle pause/resume toggle
  const handleTogglePause = useCallback(async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/control`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ action: 'toggle_pause' }),
      });

      if (!response.ok) {
        throw new Error('Failed to toggle pause');
      }

      setIsPaused(!isPaused);
      toast.success(isPaused ? 'Resumed' : 'Paused');
    } catch (err) {
      toast.error('Failed to toggle pause');
      console.error('Toggle pause error:', err);
    }
  }, [isPaused]);

  // Handle language change
  const handleLanguageChange = useCallback(async (langCode: string) => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/control`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ action: 'set_language', lang_code: langCode }),
      });

      if (!response.ok) {
        throw new Error('Failed to change language');
      }

      toast.success(`Language changed to ${LANGUAGES.find(l => l.code === langCode)?.name}`);
    } catch (err) {
      toast.error('Failed to change language');
      console.error('Language change error:', err);
    }
  }, []);

  return (
    <div className="min-h-screen bg-background p-4 md:p-6 lg:p-8">
      <div className="mx-auto max-w-7xl">
        {/* Header */}
        <header className="mb-6">
          <h1 className="text-3xl md:text-4xl font-bold bg-gradient-wellness bg-clip-text text-transparent mb-2">
            Yoga Pose Analysis
          </h1>
          <p className="text-muted-foreground">Real-time pose detection and feedback system</p>
        </header>

        {/* Main Grid Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column - Video Feed */}
          <div className="lg:col-span-2">
            <Card className="overflow-hidden shadow-soft border-2 border-border">
              <CardHeader className="bg-gradient-wellness">
                <CardTitle className="text-primary-foreground">Live Video Feed</CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                {error ? (
                  <div className="flex flex-col items-center justify-center h-[480px] bg-muted">
                    <AlertCircle className="w-16 h-16 text-destructive mb-4" />
                    <p className="text-destructive font-medium">{error}</p>
                    <p className="text-muted-foreground text-sm mt-2">
                      Make sure your Flask backend is running at {API_BASE_URL}
                    </p>
                  </div>
                ) : (
                  <div className="relative bg-black">
                    <img
                      src={`${API_BASE_URL}/video_feed`}
                      alt="Yoga pose video stream"
                      className="w-full h-auto"
                      onError={() => setError('Video stream unavailable')}
                    />
                    {isPaused && (
                      <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                        <div className="bg-card/90 backdrop-blur-sm px-6 py-3 rounded-lg">
                          <p className="text-card-foreground font-medium">⏸ Paused</p>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Right Column - Stats & Controls */}
          <div className="space-y-6">
            {/* Current Pose */}
            <Card className="shadow-soft border-2 border-border">
              <CardHeader className="pb-3">
                <CardTitle className="text-lg">Current Pose</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-4xl font-bold text-primary text-center py-4">
                  {isLoading ? '...' : state.pose}
                </p>
              </CardContent>
            </Card>

            {/* Score & Streak */}
            <Card className="shadow-soft border-2 border-border">
              <CardHeader className="pb-3">
                <CardTitle className="text-lg">Performance</CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-2 gap-4">
                <div className="text-center p-4 bg-wellness-light rounded-lg">
                  <p className="text-sm text-muted-foreground mb-1">Score</p>
                  <p className="text-3xl font-bold text-wellness-teal">{state.score}</p>
                </div>
                <div className="text-center p-4 bg-wellness-light rounded-lg">
                  <p className="text-sm text-muted-foreground mb-1">Streak</p>
                  <p className="text-3xl font-bold text-wellness-green">{state.streak}</p>
                </div>
              </CardContent>
            </Card>

            {/* Control Panel */}
            <Card className="shadow-soft border-2 border-border">
              <CardHeader className="pb-3">
                <CardTitle className="text-lg">Controls</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Pause/Resume Button */}
                <Button
                  onClick={handleTogglePause}
                  className="w-full"
                  variant={isPaused ? "default" : "secondary"}
                  size="lg"
                  disabled={isLoading}
                >
                  {isPaused ? (
                    <>
                      <PlayCircle className="mr-2 h-5 w-5" />
                      Resume
                    </>
                  ) : (
                    <>
                      <PauseCircle className="mr-2 h-5 w-5" />
                      Pause
                    </>
                  )}
                </Button>

                {/* Language Selection */}
                <div>
                  <p className="text-sm font-medium mb-2 text-foreground">Language</p>
                  <div className="grid grid-cols-3 gap-2">
                    {LANGUAGES.map((lang) => (
                      <Button
                        key={lang.code}
                        onClick={() => handleLanguageChange(lang.code)}
                        variant={state.lang === lang.code ? "default" : "outline"}
                        size="sm"
                        className="flex flex-col items-center py-3 h-auto"
                        disabled={isLoading}
                      >
                        <span className="text-2xl mb-1">{lang.emoji}</span>
                        <span className="text-xs">{lang.name}</span>
                      </Button>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Feedback Messages */}
            <Card className="shadow-soft border-2 border-border">
              <CardHeader className="pb-3">
                <CardTitle className="text-lg">Feedback</CardTitle>
              </CardHeader>
              <CardContent>
                {state.feedback.length === 0 ? (
                  <p className="text-muted-foreground text-sm text-center py-4">
                    No feedback available
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {state.feedback.map((message, index) => (
                      <li key={index}>
                        <Badge variant="secondary" className="w-full justify-start py-2 px-3">
                          {message}
                        </Badge>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
