import { useState, useEffect, useRef, useCallback } from 'react';
    const userPrompt = prompt.trim();
    if (!userPrompt || isGenerating) return;

    if (credits <= 0) {
      setTopUpOpen(true);
      return;
    }

    setPrompt('');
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
      setPrompt(userPrompt);
      setError(e instanceof Error ? e.message : 'Ошибка генерации');
      setIsGenerating(false);
      setBuildLog([]);
    }
  }, [prompt, isGenerating, credits, activeVersion, versions, streamBuildLog, startTimer, stopTimer]);
export default App;
