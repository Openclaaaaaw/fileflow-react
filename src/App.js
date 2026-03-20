import { useState, useEffect, useRef } from 'react';
import { marked } from 'marked';
import './App.css';

marked.use({ gfm: true, breaks: true });

function escapeHtml(text) {
  return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function getHeadings(md) {
  const headings = [];
  if (!md) return headings;
  const lines = md.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  lines.forEach((line) => {
    const match = line.match(/^(#{1,3})\s+(.+)$/);
    if (match) {
      const level = match[1].length;
      const text = match[2].trim();
      const id = text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
      headings.push({ level, text, id });
    }
  });
  return headings;
}

function TableOfContents({ headings }) {
  if (headings.length === 0) return null;
  
  return (
    <div className="toc-sidebar">
      <div className="toc-title">📑 Table of Contents</div>
      <div className="toc-list">
        {headings.map((h, i) => (
          <a 
            key={i} 
            href={'#' + h.id}
            className="toc-link"
            style={{ paddingLeft: (h.level - 1) * 16 + 'px' }}
          >
            {h.text}
          </a>
        ))}
      </div>
    </div>
  );
}

function Editor({ content, onChange }) {
  return (
    <div className="editor-panel">
      <div className="panel-header">Markdown</div>
      <textarea
        className="editor-textarea"
        value={content}
        onChange={(e) => onChange(e.target.value)}
        spellCheck={false}
      />
    </div>
  );
}

function Preview({ content }) {
  const [headings, setHeadings] = useState([]);
  const previewRef = useRef(null);
  
  useEffect(() => {
    if (previewRef.current) {
      const html = marked.parse(content);
      previewRef.current.innerHTML = html;
      
      // Add IDs to headings
      const hs = previewRef.current.querySelectorAll('h1, h2, h3');
      hs.forEach(h => {
        const id = h.textContent.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
        h.id = id;
      });
      
      // Update TOC
      setHeadings(getHeadings(content));
    }
  }, [content]);
  
  return (
    <div className="preview-panel">
      <div className="panel-header">Preview</div>
      <div className="preview-content" ref={previewRef}></div>
    </div>
  );
}

function FileList({ files, onSelect, onArchive }) {
  return (
    <div className="file-grid">
      {files.map((f) => (
        <div key={f.name} className="file-card">
          <div className="file-header">
            <div className="file-icon">📄</div>
            <div className="file-name">{f.name}</div>
          </div>
          <div className="file-title">{f.title}</div>
          <div className="file-meta">
            <span>📅 {new Date(f.modified).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span>
            <span>📊 {(f.size / 1024).toFixed(1)} KB</span>
          </div>
          <div className="file-actions">
            <button className="btn btn-primary" onClick={() => onSelect(f.name)}>
              ✏️ Edit
            </button>
            <button className="btn btn-secondary" onClick={() => onArchive(f.name)}>
              📦
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}

function App() {
  const [files, setFiles] = useState([]);
  const [currentFile, setCurrentFile] = useState(null);
  const [content, setContent] = useState('');
  
  const API_BASE = 'http://localhost:20000';
  
  useEffect(() => {
    loadFiles();
  }, []);
  
  const loadFiles = async () => {
    try {
      const res = await fetch(API_BASE + '/api/files');
      const data = await res.json();
      setFiles(data);
    } catch (err) {
      console.error('Failed to load files:', err);
    }
  };
  
  const selectFile = async (filename) => {
    try {
      const res = await fetch(API_BASE + '/view/' + encodeURIComponent(filename));
      const html = await res.text();
      // Extract body content from gray-matter
      const match = html.match(/<textarea[^>]*>([\s\S]*?)<\/textarea>/);
      if (match) {
        setContent(unescapeHtml(match[1]));
        setCurrentFile(filename);
      }
    } catch (err) {
      console.error('Failed to load file:', err);
    }
  };
  
  const unescapeHtml = (str) => {
    return str
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&#39;/g, "'")
      .replace(/&quot;/g, '"');
  };
  
  const saveFile = async () => {
    if (!currentFile) return;
    try {
      await fetch(API_BASE + '/save/' + encodeURIComponent(currentFile), {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: 'content=' + encodeURIComponent(content)
      });
      alert('Saved!');
    } catch (err) {
      console.error('Failed to save:', err);
    }
  };
  
  const archiveFile = async (filename) => {
    if (!confirm('Archive ' + filename + '?')) return;
    try {
      await fetch(API_BASE + '/archive/' + encodeURIComponent(filename), { method: 'POST' });
      loadFiles();
    } catch (err) {
      console.error('Failed to archive:', err);
    }
  };
  
  const backToList = () => {
    setCurrentFile(null);
    loadFiles();
  };
  
  if (currentFile) {
    const headings = getHeadings(content);
    return (
      <div className="app editor-view">
        <div className="editor-header">
          <div className="editor-header-left">
            <div className="editor-icon">📝</div>
            <h1>{currentFile}</h1>
          </div>
          <div className="editor-actions">
            <button className="btn btn-secondary" onClick={backToList}>← Back</button>
            <button className="btn btn-primary" onClick={saveFile}>💾 Save</button>
          </div>
        </div>
        
        <div className="editor-grid">
          <TableOfContents headings={headings} />
          <Editor content={content} onChange={setContent} />
          <Preview content={content} />
        </div>
      </div>
    );
  }
  
  return (
    <div className="app">
      <header>
        <h1>FileFlow</h1>
        <p>Your documents, organized</p>
      </header>
      <FileList files={files} onSelect={selectFile} onArchive={archiveFile} />
    </div>
  );
}

export default App;
