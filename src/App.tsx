import { useState, useEffect, useCallback, useRef } from 'react';
import { Header } from '@/components/Header';
import { Workspace } from '@/components/Workspace';
import { TopUpModal } from '@/components/TopUpModal';
import { PublishModal } from '@/components/PublishModal';
import { PublishedAppView } from '@/components/PublishedAppView';
import { initTelegram, getTelegramUsername } from '@/lib/telegram';
import { generateHtml, enhancePrompt } from '@/lib/openrouter';
import { publishApp, generateSlug } from '@/lib/supabase';
import { getCredits, spendCredit } from '@/lib/credits';
import { getProjects, saveProject, deleteProject, type SavedProject } from '@/lib/projects';

interface Version {
  id: number;
  label: string;
  prompt: string;
  html: string;
}

export default function App() {
  const [slug] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('app');
  });

  if (slug) return <PublishedAppView slug={slug} />;
  return <Builder />;
}

function Builder() {
  const [username, setUsername] = useState('@guest_dev');
  const [credits, setCreditsState] = useState(2);
  const [topUpOpen, setTopUpOpen] = useState(false);
  const [publishOpen, setPublishOpen] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [publishUrl, setPublishUrl] = useState('');
  const [publishSlug, setPublishSlug] = useState('');
  const [publishError, setPublishError] = useState('');

  const [prompt, setPrompt] = useState('');
  const [versions, setVersions] = useState<Version[]>([]);
  const [activeVersion, setActiveVersion] = useState(-1);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isEnhancing, setIsEnhancing] = useState(false);
  const [buildLog, setBuildLog] = useState<string[]>([]);
  const [buildTime, setBuildTime] = useState(0);
  const [error, setError] = useState('');
  const [deployUrl, setDeployUrl] = useState<string | null>(null);
  const [projects, setProjects] = useState<SavedProject[]>([]);

  const logTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const buildStart = useRef(0);
  const timeTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    initTelegram();
    setUsername(getTelegramUsername());
    setCreditsState(getCredits());
    setProjects(getProjects());
  }, []);

  const refreshCredits = useCallback(() => setCreditsState(getCredits()), []);

  const addBuildLog = useCallback((line: string) => {
    setBuildLog((prev) => [...prev, line]);
  }, []);

  const streamBuildLog = useCallback(() => {
    const steps = [
      'Initializing Syntax0 build engine...',
      'Parsing specification → components...',
      'Fetching Telegram WebApp SDK...',
      'Loading Tailwind CSS CDN...',
      'Generating UI architecture...',
      'Wiring state management & interactions...',
      'Integrating HapticFeedback & theme vars...',
      'Compiling single-file HTML5...',
      'Optimizing for mobile viewport...',
      'Finalizing render...',
    ];
    let i = 0;
    setBuildLog([]);
    addBuildLog(steps[0]);
    logTimer.current = setInterval(() => {
      i++;
      if (i < steps.length) {
        addBuildLog(steps[i]);
      } else if (logTimer.current) {
        clearInterval(logTimer.current);
        logTimer.current = null;
      }
    }, 500);
  }, [addBuildLog]);

  const startTimer = useCallback(() => {
    buildStart.current = Date.now();
    setBuildTime(0);
    timeTimer.current = setInterval(() => {
      setBuildTime((Date.now() - buildStart.current) / 1000);
    }, 100);
  }, []);

  const stopTimer = useCallback(() => {
    if (timeTimer.current) {
      clearInterval(timeTimer.current);
      timeTimer.current = null;
    }
    setBuildTime((Date.now() - buildStart.current) / 1000);
  }, []);

  const handleSubmit = useCallback(async () => {
    const userPrompt = prompt.trim();
    if (!userPrompt || isGenerating) return;

    if (credits <= 0) {
      setTopUpOpen(true);
      return;
    }

    setError('');
    setIsGenerating(true);
    streamBuildLog();
    startTimer();

    const prevHtml = activeVersion >= 0 ? versions[activeVersion]?.html : undefined;

    try {
      const html = await generateHtml({ prompt: userPrompt, previousHtml: prevHtml });
      if (logTimer.current) {
        clearInterval(logTimer.current);
        logTimer.current = null;
      }
      stopTimer();
      setBuildLog((prev) => [...prev, 'Build complete ✓', 'Rendering preview...']);

      const newVersion: Version = {
        id: versions.length,
        label: `v${versions.length + 1}`,
        prompt: userPrompt,
        html,
      };
      setVersions((prev) => [...prev, newVersion]);
      setActiveVersion(versions.length);
      setPrompt('');
      setDeployUrl(null);

      saveProject(userPrompt, html);
      setProjects(getProjects());

      spendCredit();
      setCreditsState(getCredits());

      setTimeout(() => {
        setIsGenerating(false);
        setBuildLog([]);
      }, 700);
    } catch (e) {
      if (logTimer.current) {
        clearInterval(logTimer.current);
        logTimer.current = null;
      }
      stopTimer();
      setError(e instanceof Error ? e.message : 'Ошибка генерации');
      setIsGenerating(false);
      setBuildLog([]);
    }
  }, [prompt, isGenerating, credits, activeVersion, versions, streamBuildLog, startTimer, stopTimer]);

  const handleEnhance = useCallback(async () => {
    const brief = prompt.trim();
    if (!brief || isEnhancing || isGenerating) return;

    setIsEnhancing(true);
    setError('');
    try {
      const enhanced = await enhancePrompt(brief);
      setPrompt(enhanced);
    } catch {
      setError('Не удалось улучшить ТЗ. Попробуйте снова.');
    } finally {
      setIsEnhancing(false);
    }
  }, [prompt, isEnhancing, isGenerating]);

  const handleSelectVersion = useCallback((i: number) => {
    setActiveVersion(i);
    setDeployUrl(null);
    setError('');
  }, []);

  const handleOpenProject = useCallback((p: SavedProject) => {
    const newVersion: Version = {
      id: versions.length,
      label: `v${versions.length + 1}`,
      prompt: p.prompt,
      html: p.html,
    };
    setVersions((prev) => [...prev, newVersion]);
    setActiveVersion(versions.length);
    setDeployUrl(null);
    setError('');
  }, [versions.length]);

  const handleDeleteProject = useCallback((id: string) => {
    setProjects(deleteProject(id));
  }, []);

  const handlePublish = useCallback(async () => {
    if (activeVersion < 0) return;
    const v = versions[activeVersion];
    if (!v) return;

    setPublishOpen(true);
    setIsPublishing(true);
    setPublishError('');

    try {
      const slug = generateSlug();
      await publishApp(slug, v.prompt, v.html, username);
      const url = `${window.location.origin}/?app=${slug}`;
      setPublishSlug(slug);
      setPublishUrl(url);
      setDeployUrl(url);
      setIsPublishing(false);
    } catch (e) {
      setPublishError(e instanceof Error ? e.message : 'Ошибка публикации');
      setIsPublishing(false);
    }
  }, [activeVersion, versions, username]);

  const currentHtml = activeVersion >= 0 ? versions[activeVersion]?.html ?? '' : '';
  const hasResult = activeVersion >= 0 && !!currentHtml;
  const versionLabels = versions.map((v) => v.label);

  return (
    <div className="flex flex-col h-screen bg-[#09090B] text-white overflow-hidden">
      <Header
        username={username}
        credits={credits}
        onTopUp={() => setTopUpOpen(true)}
        onPublish={handlePublish}
        versions={versionLabels}
        activeVersion={activeVersion}
        onSelectVersion={handleSelectVersion}
        canPublish={hasResult}
      />

      <main className="flex-1 overflow-hidden">
        <Workspace
          html={currentHtml}
          isGenerating={isGenerating}
          buildLog={buildLog}
          buildTime={buildTime}
          prompt={prompt}
          onPromptChange={setPrompt}
          onSubmit={handleSubmit}
          onEnhance={handleEnhance}
          isEnhancing={isEnhancing}
          hasResult={hasResult}
          deployUrl={deployUrl}
          error={error}
          projects={projects}
          onOpenProject={handleOpenProject}
          onDeleteProject={handleDeleteProject}
        />
      </main>

      <TopUpModal
        open={topUpOpen}
        onClose={() => setTopUpOpen(false)}
        onPurchased={refreshCredits}
      />

      <PublishModal
        open={publishOpen}
        onClose={() => {
          setPublishOpen(false);
          setPublishError('');
        }}
        url={publishUrl}
        slug={publishSlug}
        isPublishing={isPublishing}
        error={publishError}
      />
    </div>
  );
}
