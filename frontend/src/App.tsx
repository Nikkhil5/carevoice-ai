import { useEffect, useState } from 'react';
import { ConversationPanel } from './components/ConversationPanel';
import { Header } from './components/Header';
import { NativeVoicePanel } from './components/NativeVoicePanel';
import { VoiceAssistantPanel } from './components/VoiceAssistantPanel';
import { StorySlide } from './components/motion/StorySlide';
import { AppointmentSection } from './components/sections/AppointmentSection';
import { FinalCtaSection } from './components/sections/FinalCtaSection';
import { HeroSection } from './components/sections/HeroSection';
import { HowItWorksSection } from './components/sections/HowItWorksSection';
import { LiveVoiceSection } from './components/sections/LiveVoiceSection';
import { MeetCareVoiceSection } from './components/sections/MeetCareVoiceSection';
import { ServicesShowcaseSection } from './components/sections/ServicesShowcaseSection';
import { useAgentplaceEmbed } from './hooks/useAgentplaceEmbed';
import { useConversationManager } from './hooks/useConversationManager';
import { useVadConversationManager } from './hooks/useVadConversationManager';
import type { BookingSummary, HealthcareService, LatencyMetrics } from './types';

const NATIVE_PLACEHOLDER_BOOKING: BookingSummary = {
  service: null,
  patientName: null,
  preferredDate: null,
  preferredTime: null,
  confirmationStatus: 'Pending',
};

const NATIVE_PLACEHOLDER_METRICS: LatencyMetrics = {
  sttMs: null,
  backendRequestMs: null,
  mcpLatencyMs: null,
  ttsStartupMs: null,
  endToEndMs: null,
};

function scrollToLiveVoice() {
  document.getElementById('live-voice')?.scrollIntoView({ behavior: 'smooth' });
}

function NativeCareVoiceExperience({
  theme,
  onToggleTheme,
}: {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
}) {
  const embedStatus = useAgentplaceEmbed();
  const [selectedService, setSelectedService] =
    useState<Exclude<HealthcareService, null>>('General Consultation');

  return (
    <>
      <Header
        mode="native"
        embedStatus={embedStatus}
        theme={theme}
        onToggleTheme={onToggleTheme}
      />
      <main className="relative z-10 rounded-b-[2.25rem] bg-[#f6f4ef] shadow-[0_28px_70px_rgba(0,0,0,0.28)] sm:rounded-b-[3rem] dark:bg-[#0b0e12]">
        <StorySlide zIndex={1} className="rounded-t-none shadow-none bg-[#f6f4ef] dark:bg-[#0b0e12]">
          <HeroSection onExperienceClick={scrollToLiveVoice} />
        </StorySlide>
        <StorySlide zIndex={2} className="bg-[#111315]">
          <MeetCareVoiceSection />
        </StorySlide>
        <StorySlide zIndex={3} className="bg-[#f6f4ef] dark:bg-[#0b0e12]">
          <HowItWorksSection />
        </StorySlide>
        <StorySlide zIndex={4} className="bg-[#efece4] dark:bg-[#10151c]">
          <ServicesShowcaseSection
            selectedService={selectedService}
            onSelectService={(svc) => {
              setSelectedService(svc);
              scrollToLiveVoice();
            }}
          />
        </StorySlide>
        <StorySlide zIndex={5} pin={false} className="bg-[#faf8f4] dark:bg-[#0d1117]">
          <LiveVoiceSection modeLabel="Native Agentplace">
            <NativeVoicePanel embedStatus={embedStatus} />
          </LiveVoiceSection>
        </StorySlide>
        <StorySlide zIndex={6} pin={false} className="bg-[#f6f4ef] rounded-b-[2.25rem] sm:rounded-b-[3rem] dark:bg-[#0b0e12]">
          <AppointmentSection
            booking={NATIVE_PLACEHOLDER_BOOKING}
            metrics={NATIVE_PLACEHOLDER_METRICS}
            nativeMode
          />
        </StorySlide>
      </main>
      <FinalCtaSection onExperienceClick={scrollToLiveVoice} />
    </>
  );
}

function CustomCareVoiceExperience({
  theme,
  onToggleTheme,
}: {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
}) {
  const manager = useConversationManager();
  const [selectedService, setSelectedService] =
    useState<Exclude<HealthcareService, null>>('General Consultation');

  return (
    <>
      <Header
        mode="custom"
        isBackendConnected={manager.isBackendConnected}
        isAgentConnected={manager.isAgentConnected}
        theme={theme}
        onToggleTheme={onToggleTheme}
      />
      <main className="relative z-10 rounded-b-[2.25rem] bg-[#f6f4ef] shadow-[0_28px_70px_rgba(0,0,0,0.28)] sm:rounded-b-[3rem] dark:bg-[#0b0e12]">
        <StorySlide zIndex={1} className="rounded-t-none shadow-none bg-[#f6f4ef] dark:bg-[#0b0e12]">
          <HeroSection voiceState={manager.state} onExperienceClick={scrollToLiveVoice} />
        </StorySlide>
        <StorySlide zIndex={2} className="bg-[#111315]">
          <MeetCareVoiceSection />
        </StorySlide>
        <StorySlide zIndex={3} className="bg-[#f6f4ef] dark:bg-[#0b0e12]">
          <HowItWorksSection />
        </StorySlide>
        <StorySlide zIndex={4} className="bg-[#efece4] dark:bg-[#10151c]">
          <ServicesShowcaseSection
            selectedService={selectedService}
            onSelectService={(svc) => {
              setSelectedService(svc);
              scrollToLiveVoice();
            }}
          />
        </StorySlide>
        <StorySlide zIndex={5} pin={false} className="bg-[#faf8f4] dark:bg-[#0d1117]">
          <LiveVoiceSection modeLabel="Custom FastAPI + Sarvam" voiceState={manager.state}>
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="lg:col-span-5">
                <VoiceAssistantPanel
                  state={manager.state}
                  micPermission={manager.stt.permission}
                  interimTranscript={manager.stt.interimTranscript}
                  sttSupported={manager.stt.isSupported}
                  ttsSpeaker={manager.ttsSpeaker}
                  activeTtsProvider={manager.activeTtsProvider}
                  onChangeSpeaker={manager.setTtsSpeaker}
                  onStart={() => void manager.startConversation()}
                  onStop={manager.stopConversation}
                  onInterrupt={() => void manager.interruptAndSpeak()}
                />
              </div>
              <div className="lg:col-span-7">
                <ConversationPanel
                  messages={manager.messages}
                  state={manager.state}
                  interimTranscript={manager.stt.interimTranscript}
                  errorMessage={manager.errorMessage ?? manager.stt.error}
                  onSendText={(text) => void manager.submitMessage(text)}
                />
              </div>
            </div>
          </LiveVoiceSection>
        </StorySlide>
        <StorySlide zIndex={6} pin={false} className="bg-[#f6f4ef] rounded-b-[2.25rem] sm:rounded-b-[3rem] dark:bg-[#0b0e12]">
          <AppointmentSection booking={manager.booking} metrics={manager.metrics} />
        </StorySlide>
      </main>
      <FinalCtaSection onExperienceClick={scrollToLiveVoice} />
    </>
  );
}

function VadCareVoiceExperience({
  theme,
  onToggleTheme,
}: {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
}) {
  const manager = useVadConversationManager();
  const [selectedService, setSelectedService] =
    useState<Exclude<HealthcareService, null>>('General Consultation');

  return (
    <>
      <Header
        mode="vad"
        isBackendConnected={manager.isBackendConnected}
        isAgentConnected={manager.isAgentConnected}
        theme={theme}
        onToggleTheme={onToggleTheme}
      />
      <main className="relative z-10 rounded-b-[2.25rem] bg-[#f6f4ef] shadow-[0_28px_70px_rgba(0,0,0,0.28)] sm:rounded-b-[3rem] dark:bg-[#0b0e12]">
        <StorySlide zIndex={1} className="rounded-t-none shadow-none bg-[#f6f4ef] dark:bg-[#0b0e12]">
          <HeroSection voiceState={manager.state} onExperienceClick={scrollToLiveVoice} />
        </StorySlide>
        <StorySlide zIndex={2} className="bg-[#111315]">
          <MeetCareVoiceSection />
        </StorySlide>
        <StorySlide zIndex={3} className="bg-[#f6f4ef] dark:bg-[#0b0e12]">
          <HowItWorksSection />
        </StorySlide>
        <StorySlide zIndex={4} className="bg-[#efece4] dark:bg-[#10151c]">
          <ServicesShowcaseSection
            selectedService={selectedService}
            onSelectService={(svc) => {
              setSelectedService(svc);
              scrollToLiveVoice();
            }}
          />
        </StorySlide>
        <StorySlide zIndex={5} pin={false} className="bg-[#faf8f4] dark:bg-[#0d1117]">
          <LiveVoiceSection modeLabel="Full-Duplex Silero VAD" voiceState={manager.state}>
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="lg:col-span-5">
                <VoiceAssistantPanel
                  state={manager.state}
                  micPermission={manager.stt.permission}
                  interimTranscript={manager.stt.interimTranscript || `VAD: ${manager.vadStatus}`}
                  sttSupported={manager.stt.isSupported}
                  ttsSpeaker={manager.ttsSpeaker}
                  activeTtsProvider={manager.activeTtsProvider}
                  onChangeSpeaker={manager.setTtsSpeaker}
                  onStart={() => void manager.startConversation()}
                  onStop={manager.stopConversation}
                  onInterrupt={() => void manager.interruptAndSpeak()}
                />
              </div>
              <div className="lg:col-span-7">
                <ConversationPanel
                  messages={manager.messages}
                  state={manager.state}
                  interimTranscript={manager.stt.interimTranscript}
                  errorMessage={manager.errorMessage}
                  onSendText={(text) => void manager.submitMessage(text)}
                />
              </div>
            </div>
          </LiveVoiceSection>
        </StorySlide>
        <StorySlide zIndex={6} pin={false} className="bg-[#f6f4ef] rounded-b-[2.25rem] sm:rounded-b-[3rem] dark:bg-[#0b0e12]">
          <AppointmentSection booking={manager.booking} metrics={manager.metrics} />
        </StorySlide>
      </main>
      <FinalCtaSection onExperienceClick={scrollToLiveVoice} />
    </>
  );
}

/**
 * CareVoice AI — Root Application Router
 *
 * Routes by query parameter without adding an extra router dependency:
 * - `/`            -> Native Agentplace Voice Embed (default experience)
 * - `/?mode=custom` -> Custom FastAPI + MCP + Sarvam Bulbul v4 Flash + Web Speech API
 * - `/?mode=vad`    -> Full-Duplex Silero VAD + Web Audio API immediate barge-in
 */
export function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const modeParam =
    typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search).get('mode')
      : null;

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  const toggleTheme = () => setTheme((t) => (t === 'light' ? 'dark' : 'light'));

  return (
    <div className="min-h-screen bg-[#f6f4ef] text-[#111315] transition-colors dark:bg-[#0b0e12] dark:text-[#f4f2ec]">
      {modeParam === 'vad' ? (
        <VadCareVoiceExperience theme={theme} onToggleTheme={toggleTheme} />
      ) : modeParam === 'custom' ? (
        <CustomCareVoiceExperience theme={theme} onToggleTheme={toggleTheme} />
      ) : (
        <NativeCareVoiceExperience theme={theme} onToggleTheme={toggleTheme} />
      )}
    </div>
  );
}

export default App;
