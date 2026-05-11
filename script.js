        let count = 0;

        function addResume() {
            count++;
            const div = document.createElement('div');
            div.className = 'resume-entry';
            div.innerHTML = `
      <span class="resume-num">#${count}</span>
      <textarea rows="5" placeholder="Paste resume ${count} here — work history, skills, education..."></textarea>
      <button class="btn-remove" onclick="this.parentElement.remove(); renumber();" title="Remove">×</button>`;
            document.getElementById('resumeStack').appendChild(div);
        }

        function renumber() {
            document.querySelectorAll('#resumeStack .resume-num')
                .forEach((el, i) => el.textContent = `#${i + 1}`);
        }

        addResume(); addResume();

        function scoreClass(s) { return s >= 75 ? 'score-hi' : s >= 50 ? 'score-md' : 'score-lo'; }
        function barColor(s) { return s >= 75 ? '#22c55e' : s >= 50 ? '#f59e0b' : '#ef4444'; }
        function rankClass(i) { return i === 0 ? 'rank-1' : i === 1 ? 'rank-2' : i === 2 ? 'rank-3' : 'rank-other'; }

        const API_KEY = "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"; // ← paste here

        async function run() {
            const jd = document.getElementById('jd').value.trim();
            if (!jd) { alert('Please enter a job description.'); return; }

            const resumes = Array.from(document.querySelectorAll('#resumeStack textarea'))
                .map(t => t.value.trim()).filter(Boolean);
            if (!resumes.length) { alert('Please add at least one resume.'); return; }

            const btn = document.getElementById('runBtn');
            btn.disabled = true;
            btn.textContent = 'Analyzing candidates...';

            document.getElementById('resultsArea').innerHTML =
                `<div class="loading"><div class="spinner"></div><span>AI is reading resumes and scoring matches…</span></div>`;

            const prompt = `You are an expert HR recruiter.

JOB DESCRIPTION:
${jd}

RESUMES:
${resumes.map((r, i) => `Candidate ${i + 1}:\n${r}`).join('\n\n')}

Return ONLY JSON array. No explanation.

Format:
[
{
"candidate": 1,
"name": "Candidate 1",
"overall_score": 0-100,
"skill_match": 0-100,
"experience_match": 0-100,
"education_match": 0-100,
"strengths": ["", ""],
"weaknesses": ["", ""],
"summary": ""
}
]

Sort by overall_score descending.`;

            try {
                const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        "Authorization": `Bearer ${API_KEY}`,
                        "HTTP-Referer": "http://localhost",
                        "X-Title": "AI Resume Screener"
                    },
                    body: JSON.stringify({
                        model: "meta-llama/llama-3-8b-instruct",
                        messages: [{ role: "user", content: prompt }],
                        temperature: 0.3
                    })
                });

                const data = await res.json();

                if (!res.ok) throw new Error(data.error?.message || "API error");

                let raw = data.choices?.[0]?.message?.content || "";

                // Remove markdown
                raw = raw.replace(/```json|```/g, '').trim();

                // Extract ONLY the JSON array
                const start = raw.indexOf('[');
                const end = raw.lastIndexOf(']');

                if (start === -1 || end === -1) {
                    throw new Error("Model did not return valid JSON");
                }

                const jsonString = raw.substring(start, end + 1);

                const candidates = JSON.parse(jsonString);

                const area = document.getElementById('resultsArea');
                area.innerHTML = `<div class="results-title">Ranked candidates — ${candidates.length} total</div>`;

                candidates.forEach((c, i) => {
                    const sc = c.overall_score;

                    const card = document.createElement('div');
                    card.className = 'candidate-card';

                    card.innerHTML = `
          <div class="card-top">
            <div class="rank-circle ${rankClass(i)}">${i + 1}</div>
            <div class="cand-name">${c.name}</div>
            <span class="score-pill ${scoreClass(sc)}">${sc}%</span>
          </div>

          ${[['Skills', c.skill_match], ['Experience', c.experience_match], ['Education', c.education_match]].map(([l, v]) => `
          <div class="bar-row">
            <span class="bar-label">${l}</span>
            <div class="bar-bg">
              <div class="bar-fill" style="width:${v}%;background:${barColor(v)}"></div>
            </div>
            <span class="bar-val">${v}%</span>
          </div>`).join('')}

          <div class="sw-grid">
            <div class="sw-box">
              <div class="sw-label green">Strengths</div>
              ${(c.strengths || []).map(s => `<div class="sw-item">${s}</div>`).join('')}
            </div>
            <div class="sw-box">
              <div class="sw-label red">Gaps</div>
              ${(c.weaknesses || []).map(w => `<div class="sw-item">${w}</div>`).join('')}
            </div>
          </div>

          <div class="summary">${c.summary}</div>
        `;

                    area.appendChild(card);
                });

            } catch (e) {
                document.getElementById('resultsArea').innerHTML =
                    `<div class="error">Error: ${e.message}</div>`;
            }

            btn.disabled = false;
            btn.textContent = 'Screen & Rank Candidates';
        }
    