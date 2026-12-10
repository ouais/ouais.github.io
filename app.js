(() => {
    const thoughtsListView = document.getElementById('thoughts-list-view');
    const thoughtsListEl = document.getElementById('thoughts-list');
    const thoughtsPostView = document.getElementById('thoughts-post-view');
    const backToThoughtsBtn = document.getElementById('back-to-thoughts');
    const postDateEl = document.getElementById('post-date');
    const postTitleEl = document.getElementById('post-title');
    const postBodyEl = document.getElementById('post-body');

    let postsCache = null;

    function formatDate(isoDate) {
        const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate || '');
        if (!match) return isoDate || '';
        const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
        return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    }

    function escapeHtml(str) {
        return str
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function formatInline(text) {
        let out = escapeHtml(text);
        out = out.replace(/`([^`]+)`/g, '<code>$1</code>');
        out = out.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+|\/[^\s)]+|#[^\s)]+)\)/g, (_, label, url) => {
            const external = url.startsWith('http') ? ' target="_blank" rel="noopener"' : '';
            return `<a href="${url}"${external}>${label}</a>`;
        });
        out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
        out = out.replace(/\*([^*]+)\*/g, '<em>$1</em>');
        return out;
    }

    function markdownToHtml(md) {
        const lines = md.replace(/\r\n/g, '\n').split('\n');
        const html = [];
        let i = 0;

        while (i < lines.length) {
            const line = lines[i];

            if (line.trim() === '') {
                i++;
                continue;
            }

            // Fenced code block
            if (line.trim().startsWith('```')) {
                const codeLines = [];
                i++;
                while (i < lines.length && !lines[i].trim().startsWith('```')) {
                    codeLines.push(escapeHtml(lines[i]));
                    i++;
                }
                i++;
                html.push(`<pre><code>${codeLines.join('\n')}</code></pre>`);
                continue;
            }

            // Horizontal rule
            if (/^---+$/.test(line.trim())) {
                html.push('<hr>');
                i++;
                continue;
            }

            // Headings
            const headingMatch = line.match(/^(#{1,3})\s+(.+)$/);
            if (headingMatch) {
                const level = Math.min(headingMatch[1].length + 1, 3);
                html.push(`<h${level}>${formatInline(headingMatch[2].trim())}</h${level}>`);
                i++;
                continue;
            }

            // Blockquote
            if (line.startsWith('> ')) {
                const quoteLines = [];
                while (i < lines.length && lines[i].startsWith('> ')) {
                    quoteLines.push(formatInline(lines[i].slice(2)));
                    i++;
                }
                html.push(`<blockquote><p>${quoteLines.join(' ')}</p></blockquote>`);
                continue;
            }

            // Unordered list
            if (/^[-*]\s+/.test(line)) {
                const items = [];
                while (i < lines.length && /^[-*]\s+/.test(lines[i])) {
                    items.push(`<li>${formatInline(lines[i].replace(/^[-*]\s+/, ''))}</li>`);
                    i++;
                }
                html.push(`<ul>${items.join('')}</ul>`);
                continue;
            }

            // Ordered list
            if (/^\d+\.\s+/.test(line)) {
                const items = [];
                while (i < lines.length && /^\d+\.\s+/.test(lines[i])) {
                    items.push(`<li>${formatInline(lines[i].replace(/^\d+\.\s+/, ''))}</li>`);
                    i++;
                }
                html.push(`<ol>${items.join('')}</ol>`);
                continue;
            }

            // Paragraph
            const paraLines = [];
            while (
                i < lines.length &&
                lines[i].trim() !== '' &&
                !lines[i].trim().startsWith('```') &&
                !/^(#{1,3})\s+/.test(lines[i]) &&
                !lines[i].startsWith('> ') &&
                !/^[-*]\s+/.test(lines[i]) &&
                !/^\d+\.\s+/.test(lines[i]) &&
                !/^---+$/.test(lines[i].trim())
            ) {
                paraLines.push(formatInline(lines[i].trim()));
                i++;
            }
            html.push(`<p>${paraLines.join(' ')}</p>`);
        }

        return html.join('\n');
    }

    async function loadPostsIndex() {
        if (postsCache) return postsCache;
        const res = await fetch('thoughts/index.json');
        if (!res.ok) throw new Error('Failed to load thoughts index');
        postsCache = await res.json();
        return postsCache;
    }

    async function renderThoughtsList() {
        thoughtsPostView.hidden = true;
        thoughtsListView.hidden = false;

        try {
            const posts = await loadPostsIndex();
            if (!posts.length) {
                thoughtsListEl.innerHTML = '<li class="empty-state">Nothing published yet.</li>';
                return;
            }

            thoughtsListEl.innerHTML = posts
                .map(
                    (post) => `
                <li class="thought-item">
                    <a class="thought-link" href="#thoughts/${encodeURIComponent(post.slug)}">
                        <div class="thought-meta">
                            <span class="thought-title">${escapeHtml(post.title)}</span>
                            <time class="thought-date">${escapeHtml(formatDate(post.date))}</time>
                        </div>
                        ${post.summary ? `<p class="thought-summary">${escapeHtml(post.summary)}</p>` : ''}
                    </a>
                </li>`
                )
                .join('');
        } catch {
            thoughtsListEl.innerHTML =
                '<li class="empty-state">Could not load thoughts. Serve this site over HTTP to preview markdown posts.</li>';
        }
    }

    async function renderThoughtPost(slug) {
        thoughtsListView.hidden = true;
        thoughtsPostView.hidden = false;
        postBodyEl.innerHTML = '<p class="empty-state">Loading...</p>';

        try {
            const posts = await loadPostsIndex();
            const meta = posts.find((p) => p.slug === slug);
            if (!meta) {
                postTitleEl.textContent = 'Not found';
                postDateEl.textContent = '';
                postBodyEl.innerHTML = '<p>This note could not be found.</p>';
                return;
            }

            const res = await fetch(`thoughts/${encodeURIComponent(slug)}.md`);
            if (!res.ok) throw new Error('Post not found');
            const md = await res.text();

            postTitleEl.textContent = meta.title;
            postDateEl.textContent = formatDate(meta.date);
            postBodyEl.innerHTML = markdownToHtml(md);
            window.scrollTo({ top: 0, behavior: 'instant' });
        } catch {
            postTitleEl.textContent = 'Unavailable';
            postDateEl.textContent = '';
            postBodyEl.innerHTML = '<p>Could not load this post.</p>';
        }
    }

    function handleRoute() {
        const rawHash = window.location.hash.replace(/^#/, '');
        if (rawHash.startsWith('thoughts/')) {
            const slug = decodeURIComponent(rawHash.slice('thoughts/'.length));
            renderThoughtPost(slug);
            return;
        }

        renderThoughtsList();
    }

    backToThoughtsBtn.addEventListener('click', () => {
        window.location.hash = 'thoughts';
    });

    window.addEventListener('hashchange', handleRoute);
    handleRoute();
})();
