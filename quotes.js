(function () {
  const QUOTE_COLOR = '#e879f9';

  const style = document.createElement('style');
  style.textContent = `.tm-colored-quote, .tm-colored-quote * { color: ${QUOTE_COLOR} !important; }`;
  document.head.appendChild(style);

  function processBlock(block) {
    if (!block || block.closest('pre, code, textarea, input, script, style')) return;

    const text = block.textContent;
    if (!text || !/["“”„]/.test(text)) return;

    // Collect all text nodes inside this paragraph/block
    const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (!node.parentElement) return NodeFilter.FILTER_REJECT;
        if (node.parentElement.closest('pre, code, textarea, input, script, style')) {
          return NodeFilter.FILTER_REJECT;
        }
        return NodeFilter.FILTER_ACCEPT;
      },
    });

    const textNodes = [];
    let current;
    while ((current = walker.nextNode())) {
      textNodes.push(current);
    }

    // Build a virtual map of characters across all text nodes in the block
    let fullText = '';
    const map = [];
    for (const node of textNodes) {
      const val = node.nodeValue;
      for (let i = 0; i < val.length; i++) {
        map.push({ node, offset: i });
        fullText += val[i];
      }
    }

    // Find every complete quote pair ("..." or “...”) across the combined text
    const quoteRegex = /("[^"\n]+"|“[^”\n]+”)/g;
    const ranges = [];
    let match;
    while ((match = quoteRegex.exec(fullText)) !== null) {
      ranges.push({
        start: match.index,
        end: match.index + match[0].length,
      });
    }

    if (ranges.length === 0) return;

    // Check if already wrapped properly to avoid infinite observer loops
    const existingSpans = block.querySelectorAll('.tm-colored-quote');
    let existingLength = 0;
    existingSpans.forEach((s) => (existingLength += s.textContent.length));
    const expectedLength = ranges.reduce((acc, r) => acc + (r.end - r.start), 0);
    if (existingSpans.length > 0 && existingLength === expectedLength) return;

    // Unwrap old spans in this block before re-wrapping cleanly (handles streaming updates)
    existingSpans.forEach((span) => {
      const parent = span.parentNode;
      while (span.firstChild) {
        parent.insertBefore(span.firstChild, span);
      }
      parent.removeChild(span);
    });
    block.normalize();

    // Rebuild text node map after normalizing
    const cleanWalker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (!node.parentElement) return NodeFilter.FILTER_REJECT;
        if (node.parentElement.closest('pre, code, textarea, input, script, style')) {
          return NodeFilter.FILTER_REJECT;
        }
        return NodeFilter.FILTER_ACCEPT;
      },
    });

    const cleanNodes = [];
    while ((current = cleanWalker.nextNode())) {
      cleanNodes.push(current);
    }

    const cleanMap = [];
    for (const node of cleanNodes) {
      const val = node.nodeValue;
      for (let i = 0; i < val.length; i++) {
        cleanMap.push({ node, offset: i });
      }
    }

    // Group contiguous characters per text node that fall inside any quote range
    const nodeSlices = new Map();
    for (const r of ranges) {
      for (let idx = r.start; idx < r.end; idx++) {
        const entry = cleanMap[idx];
        if (!entry) continue;
        if (!nodeSlices.has(entry.node)) {
          nodeSlices.set(entry.node, new Set());
        }
        nodeSlices.get(entry.node).add(entry.offset);
      }
    }

    // Wrap the quoted segments inside each affected text node
    nodeSlices.forEach((offsetSet, textNode) => {
      const val = textNode.nodeValue;
      const frag = document.createDocumentFragment();
      let buf = '';
      let inQuote = offsetSet.has(0);

      for (let i = 0; i < val.length; i++) {
        const charInQuote = offsetSet.has(i);
        if (charInQuote === inQuote) {
          buf += val[i];
        } else {
          if (inQuote) {
            const span = document.createElement('span');
            span.className = 'tm-colored-quote';
            span.textContent = buf;
            frag.appendChild(span);
          } else {
            frag.appendChild(document.createTextNode(buf));
          }
          buf = val[i];
          inQuote = charInQuote;
        }
      }

      if (buf) {
        if (inQuote) {
          const span = document.createElement('span');
          span.className = 'tm-colored-quote';
          span.textContent = buf;
          frag.appendChild(span);
        } else {
          frag.appendChild(document.createTextNode(buf));
        }
      }

      textNode.parentNode.replaceChild(frag, textNode);
    });
  }

  function scanAll(root) {
    if (!root || root.nodeType !== Node.ELEMENT_NODE) return;
    const blocks = root.matches?.('p, li, blockquote, div')
      ? [root, ...root.querySelectorAll('p, li, blockquote')]
      : root.querySelectorAll('p, li, blockquote');

    blocks.forEach((block) => {
      // Only process leaf-level text blocks so we don't double-process parent containers
      if (!block.querySelector('p, li, blockquote')) {
        processBlock(block);
      }
    });
  }

  let scheduled = false;
  const observer = new MutationObserver(() => {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      scanAll(document.body);
    });
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true,
    characterData: true,
  });

  scanAll(document.body);
})();
