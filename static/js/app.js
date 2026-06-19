/**
 * BigQuery Release Notes Explorer - Application Logic
 */

document.addEventListener('DOMContentLoaded', () => {
    // Setup Theme Toggle Switch
    const themeToggle = document.getElementById('theme-toggle');
    const currentTheme = localStorage.getItem('theme') || 'dark';

    // Apply the saved theme on load
    if (currentTheme === 'light') {
        document.documentElement.setAttribute('data-theme', 'light');
        if (themeToggle) {
            themeToggle.checked = true;
        }
    } else {
        document.documentElement.setAttribute('data-theme', 'dark');
        if (themeToggle) {
            themeToggle.checked = false;
        }
    }

    if (themeToggle) {
        themeToggle.addEventListener('change', (e) => {
            if (e.target.checked) {
                document.documentElement.setAttribute('data-theme', 'light');
                localStorage.setItem('theme', 'light');
                showToast('Switched to Light Theme');
            } else {
                document.documentElement.setAttribute('data-theme', 'dark');
                localStorage.setItem('theme', 'dark');
                showToast('Switched to Dark Theme');
            }
        });
    }

    // App State
    let allNotes = [];
    let filteredNotes = [];
    let searchQuery = '';
    let activeCategory = 'all';
    let sortBy = 'newest';
    let isRefreshing = false;

    // DOM Elements
    const refreshBtn = document.getElementById('refresh-btn');
    const syncStatusEl = document.getElementById('sync-status');
    const searchInput = document.getElementById('search-input');
    const clearSearchBtn = document.getElementById('clear-search-btn');
    const categoryFiltersContainer = document.getElementById('category-filters');
    const sortSelect = document.getElementById('sort-select');
    const loadingState = document.getElementById('loading-state');
    const emptyState = document.getElementById('empty-state');
    const notesFeed = document.getElementById('notes-feed');
    const resetFiltersBtn = document.getElementById('reset-filters-btn');

    // Stat Values
    const valTotalDays = document.getElementById('val-total-days');
    const valFeatures = document.getElementById('val-features');
    const valIssues = document.getElementById('val-issues');
    const valLatestDate = document.getElementById('val-latest-date');

    // Toast Notification Helper
    function showToast(message, type = 'success') {
        // Remove existing toast if any
        const existingToast = document.querySelector('.toast');
        if (existingToast) {
            existingToast.remove();
        }

        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        
        let iconSvg = '';
        if (type === 'success') {
            iconSvg = `<svg fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>`;
        } else {
            iconSvg = `<svg fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"></path></svg>`;
        }

        toast.innerHTML = `
            ${iconSvg}
            <span>${message}</span>
        `;
        document.body.appendChild(toast);

        // Force reflow
        toast.offsetHeight;

        // Animate in
        toast.classList.add('show');

        // Animate out and remove
        setTimeout(() => {
            toast.classList.remove('show');
            setTimeout(() => {
                toast.remove();
            }, 300);
        }, 3000);
    }

    // Format Relative Time
    function formatRelativeTime(timestamp) {
        if (!timestamp) return 'Never';
        const seconds = Math.floor((new Date() - new Date(timestamp * 1000)) / 1000);
        if (seconds < 60) return 'Just now';
        const minutes = Math.floor(seconds / 60);
        if (minutes < 60) return `${minutes}m ago`;
        const hours = Math.floor(minutes / 60);
        if (hours < 24) return `${hours}h ago`;
        return new Date(timestamp * 1000).toLocaleDateString();
    }

    // Fetch Release Notes
    async function loadNotes(force = false) {
        if (isRefreshing) return;
        isRefreshing = true;

        // Toggle Loading Button State
        refreshBtn.classList.add('loading');
        refreshBtn.disabled = true;

        if (allNotes.length === 0) {
            notesFeed.style.display = 'none';
            emptyState.style.display = 'none';
            loadingState.style.display = 'flex';
        }

        const endpoint = force ? '/api/refresh' : '/api/notes';

        try {
            const response = await fetch(endpoint);
            if (!response.ok) throw new Error('Failed to fetch release notes.');
            
            const data = await response.json();
            if (data.status === 'success') {
                allNotes = data.notes;
                
                // Update Sync Status
                syncStatusEl.textContent = `Synced ${formatRelativeTime(data.last_fetched)}`;
                syncStatusEl.dataset.timestamp = data.last_fetched;

                // Update Stats
                calculateStats();

                // Build category filters dynamically with current count
                renderCategoryFilters();

                // Filter, Sort, and Render
                filterAndSortNotes();

                if (force) {
                    showToast('Feed refreshed successfully!');
                }
            } else {
                throw new Error(data.message || 'Unknown backend error.');
            }
        } catch (error) {
            console.error('Error fetching release notes:', error);
            showToast(error.message || 'Error loading release notes.', 'error');
            syncStatusEl.textContent = 'Sync failed';
            
            if (allNotes.length === 0) {
                notesFeed.style.display = 'none';
                emptyState.style.display = 'flex';
            }
        } finally {
            isRefreshing = false;
            refreshBtn.classList.remove('loading');
            refreshBtn.disabled = false;
            loadingState.style.display = 'none';
        }
    }

    // Calculate Stats
    function calculateStats() {
        valTotalDays.textContent = allNotes.length;

        let featureCount = 0;
        let issueCount = 0;

        allNotes.forEach(note => {
            note.items.forEach(item => {
                const cat = item.category.toLowerCase();
                if (cat === 'feature') {
                    featureCount++;
                } else if (cat === 'issue' || cat === 'deprecation' || cat === 'deprecated') {
                    issueCount++;
                }
            });
        });

        valFeatures.textContent = featureCount;
        valIssues.textContent = issueCount;

        if (allNotes.length > 0) {
            valLatestDate.textContent = allNotes[0].date;
        } else {
            valLatestDate.textContent = '-';
        }
    }

    // Render Category Filters Dynamically
    function renderCategoryFilters() {
        // Count categories
        const counts = {
            all: 0,
            feature: 0,
            announcement: 0,
            issue: 0,
            deprecation: 0,
            general: 0
        };

        allNotes.forEach(note => {
            note.items.forEach(item => {
                counts.all++;
                const cat = item.category.toLowerCase();
                if (cat === 'feature') {
                    counts.feature++;
                } else if (cat === 'announcement' || cat === 'changed') {
                    counts.announcement++;
                } else if (cat === 'issue') {
                    counts.issue++;
                } else if (cat === 'deprecation' || cat === 'deprecated') {
                    counts.deprecation++;
                } else {
                    counts.general++;
                }
            });
        });

        // Categories metadata for rendering
        const categories = [
            { id: 'all', label: 'All', count: counts.all },
            { id: 'feature', label: 'Features', count: counts.feature },
            { id: 'announcement', label: 'Announcements', count: counts.announcement },
            { id: 'issue', label: 'Issues', count: counts.issue },
            { id: 'deprecation', label: 'Deprecations', count: counts.deprecation },
            { id: 'general', label: 'General', count: counts.general }
        ];

        // Keep active selection if possible, otherwise reset to 'all'
        if (!categories.find(c => c.id === activeCategory && c.count > 0)) {
            activeCategory = 'all';
        }

        categoryFiltersContainer.innerHTML = '';
        categories.forEach(cat => {
            // Only render filters that have items, except for 'all'
            if (cat.id === 'all' || cat.count > 0) {
                const button = document.createElement('button');
                button.className = `filter-badge ${activeCategory === cat.id ? 'active' : ''}`;
                button.dataset.category = cat.id;
                button.id = `filter-${cat.id}`;
                button.innerHTML = `${cat.label} <span class="count">${cat.count}</span>`;
                
                button.addEventListener('click', () => {
                    document.querySelectorAll('.filter-badge').forEach(b => b.classList.remove('active'));
                    button.classList.add('active');
                    activeCategory = cat.id;
                    filterAndSortNotes();
                });
                
                categoryFiltersContainer.appendChild(button);
            }
        });
    }

    // Filter and Sort Notes
    function filterAndSortNotes() {
        filteredNotes = [];

        // 1. Process each date card
        allNotes.forEach(note => {
            const matchingItems = [];

            note.items.forEach(item => {
                // Category Filter
                const itemCat = item.category.toLowerCase();
                let categoryMatches = false;

                if (activeCategory === 'all') {
                    categoryMatches = true;
                } else if (activeCategory === 'feature' && itemCat === 'feature') {
                    categoryMatches = true;
                } else if (activeCategory === 'announcement' && (itemCat === 'announcement' || itemCat === 'changed')) {
                    categoryMatches = true;
                } else if (activeCategory === 'issue' && itemCat === 'issue') {
                    categoryMatches = true;
                } else if (activeCategory === 'deprecation' && (itemCat === 'deprecation' || itemCat === 'deprecated')) {
                    categoryMatches = true;
                } else if (activeCategory === 'general' && itemCat !== 'feature' && itemCat !== 'announcement' && itemCat !== 'changed' && itemCat !== 'issue' && itemCat !== 'deprecation' && itemCat !== 'deprecated') {
                    categoryMatches = true;
                }

                if (!categoryMatches) return;

                // Search Query Filter
                if (searchQuery) {
                    const searchLower = searchQuery.toLowerCase();
                    const textContent = item.html.toLowerCase();
                    const catContent = item.category.toLowerCase();
                    const dateContent = note.date.toLowerCase();

                    if (!textContent.includes(searchLower) && 
                        !catContent.includes(searchLower) && 
                        !dateContent.includes(searchLower)) {
                        return; // No match
                    }
                }

                // If both category and search query match, keep the item
                matchingItems.push(item);
            });

            // If the card has any matching items, include it in the feed
            if (matchingItems.length > 0) {
                filteredNotes.push({
                    ...note,
                    items: matchingItems
                });
            }
        });

        // 2. Sort notes
        filteredNotes.sort((a, b) => {
            const dateA = new Date(a.raw_date);
            const dateB = new Date(b.raw_date);
            return sortBy === 'newest' ? dateB - dateA : dateA - dateB;
        });

        // 3. Render feed
        renderFeed();
    }

    // Render the notes feed cards to DOM
    function renderFeed() {
        notesFeed.innerHTML = '';

        if (filteredNotes.length === 0) {
            notesFeed.style.display = 'none';
            emptyState.style.display = 'flex';
            return;
        }

        emptyState.style.display = 'none';
        notesFeed.style.display = 'flex';

        filteredNotes.forEach((note, index) => {
            const card = document.createElement('article');
            card.className = 'release-card';
            card.style.animation = `fadeInUp 0.4s ease forwards`;
            card.style.animationDelay = `${Math.min(index * 0.05, 0.4)}s`;
            card.style.opacity = 0;

            // Generate release items HTML
            let itemsHtml = '';
            note.items.forEach(item => {
                const catLower = item.category.toLowerCase();
                let badgeClass = 'badge-general';
                let displayCategory = item.category;

                if (catLower === 'feature') {
                    badgeClass = 'badge-feature';
                } else if (catLower === 'issue') {
                    badgeClass = 'badge-issue';
                } else if (catLower === 'deprecation' || catLower === 'deprecated') {
                    badgeClass = 'badge-deprecation';
                    displayCategory = 'Deprecation';
                } else if (catLower === 'announcement' || catLower === 'changed') {
                    badgeClass = 'badge-announcement';
                }

                itemsHtml += `
                    <div class="release-item">
                        <div class="item-meta">
                            <span class="item-badge ${badgeClass}">${displayCategory}</span>
                        </div>
                        <div class="item-desc">${item.html}</div>
                    </div>
                `;
            });

            // Generate clean text content for the clipboard copy button
            let contentText = `${note.date}\n`;
            note.items.forEach(item => {
                const tempDiv = document.createElement('div');
                tempDiv.innerHTML = item.html;
                const cleanText = (tempDiv.textContent || tempDiv.innerText || '').trim();
                contentText += `\n[${item.category}] ${cleanText}\n`;
            });
            contentText += `\nSource: ${note.link}`;

            // Card structure
            card.innerHTML = `
                <div class="card-header">
                    <div class="card-title-group">
                        <svg class="card-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/>
                            <line x1="16" y1="2" x2="16" y2="6"/>
                            <line x1="8" y1="2" x2="8" y2="6"/>
                            <line x1="3" y1="10" x2="21" y2="10"/>
                        </svg>
                        <h3 class="card-date">${note.date}</h3>
                    </div>
                    <div class="card-actions">
                        <button class="card-link-btn copy-content-btn" title="Copy updates text to clipboard" aria-label="Copy updates text to clipboard">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <rect x="9" y="9" width="13" height="13" rx="2" ry="2"/>
                                <path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/>
                            </svg>
                        </button>
                        <button class="card-link-btn copy-link-btn" data-link="${note.link}" title="Copy link to this release" aria-label="Copy link to this release">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <path d="M10 13a5 5 0 007.54.54l3-3a5 5 0 00-7.07-7.07l-1.72 1.71"/>
                                <path d="M14 11a5 5 0 00-7.54-.54l-3 3a5 5 0 007.07 7.07l1.71-1.71"/>
                            </svg>
                        </button>
                        <a href="${note.link}" target="_blank" rel="noopener" class="card-link-btn" title="Open source release notes" aria-label="View source release notes">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <path d="M18 13v6a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2h6"/>
                                <polyline points="15 3 21 3 21 9"/>
                                <line x1="10" y1="14" x2="21" y2="3"/>
                            </svg>
                        </a>
                    </div>
                </div>
                <div class="card-body">
                    ${itemsHtml}
                </div>
            `;

            // Setup Content Copier
            const copyContentBtn = card.querySelector('.copy-content-btn');
            copyContentBtn.addEventListener('click', () => {
                navigator.clipboard.writeText(contentText)
                    .then(() => showToast('Release notes text copied!'))
                    .catch(() => showToast('Failed to copy text.', 'error'));
            });

            // Setup Link Copier
            const copyLinkBtn = card.querySelector('.copy-link-btn');
            copyLinkBtn.addEventListener('click', () => {
                const link = copyLinkBtn.dataset.link;
                navigator.clipboard.writeText(link)
                    .then(() => showToast('Link copied to clipboard!'))
                    .catch(() => showToast('Failed to copy link.', 'error'));
            });

            notesFeed.appendChild(card);
        });
    }

    // Setup Search Logic
    let searchTimeout;
    searchInput.addEventListener('input', (e) => {
        searchQuery = e.target.value;
        
        // Show/hide clear button
        if (searchQuery) {
            clearSearchBtn.style.display = 'flex';
        } else {
            clearSearchBtn.style.display = 'none';
        }

        // Debounce search filtering
        clearTimeout(searchTimeout);
        searchTimeout = setTimeout(() => {
            filterAndSortNotes();
        }, 150);
    });

    clearSearchBtn.addEventListener('click', () => {
        searchInput.value = '';
        searchQuery = '';
        clearSearchBtn.style.display = 'none';
        filterAndSortNotes();
        searchInput.focus();
    });

    // Setup Sort Logic
    sortSelect.addEventListener('change', (e) => {
        sortBy = e.target.value;
        filterAndSortNotes();
    });

    // Setup Refresh Logic
    refreshBtn.addEventListener('click', () => {
        loadNotes(true);
    });

    // Setup Reset Filters Button
    resetFiltersBtn.addEventListener('click', () => {
        searchInput.value = '';
        searchQuery = '';
        clearSearchBtn.style.display = 'none';
        
        activeCategory = 'all';
        document.querySelectorAll('.filter-badge').forEach(b => {
            b.classList.remove('active');
            if (b.dataset.category === 'all') b.classList.add('active');
        });

        sortSelect.value = 'newest';
        sortBy = 'newest';

        filterAndSortNotes();
    });

    // Setup Export to CSV Logic
    const exportCsvBtn = document.getElementById('export-csv-btn');
    if (exportCsvBtn) {
        exportCsvBtn.addEventListener('click', () => {
            if (filteredNotes.length === 0) {
                showToast('No notes available to export.', 'error');
                return;
            }

            // CSV Headers
            const headers = ['Date', 'Category', 'Description', 'Link'];
            const rows = [];

            filteredNotes.forEach(note => {
                note.items.forEach(item => {
                    // Extract clean text content from HTML description
                    const tempDiv = document.createElement('div');
                    tempDiv.innerHTML = item.html;
                    const cleanText = (tempDiv.textContent || tempDiv.innerText || '').trim();
                    
                    // Double quotes are escaped by doubling them: " -> ""
                    const escapedText = cleanText.replace(/"/g, '""');
                    const escapedCategory = item.category.replace(/"/g, '""');
                    const escapedDate = note.date.replace(/"/g, '""');
                    const escapedLink = note.link.replace(/"/g, '""');

                    rows.push([
                        `"${escapedDate}"`,
                        `"${escapedCategory}"`,
                        `"${escapedText}"`,
                        `"${escapedLink}"`
                    ]);
                });
            });

            // Build CSV content
            let csvContent = headers.join(",") + "\n";
            rows.forEach(row => {
                csvContent += row.join(",") + "\n";
            });

            const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.setAttribute("href", url);
            link.setAttribute("download", `bigquery_release_notes_${activeCategory}_${new Date().toISOString().slice(0, 10)}.csv`);
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            showToast('CSV exported successfully!');
        });
    }

    // Relative Time Sync Updater
    setInterval(() => {
        const timestamp = syncStatusEl.dataset.timestamp;
        if (timestamp && !isRefreshing) {
            syncStatusEl.textContent = `Synced ${formatRelativeTime(parseInt(timestamp))}`;
        }
    }, 30000);

    // Dynamic Keyframe Animation inject
    const styleSheet = document.createElement("style");
    styleSheet.textContent = `
        @keyframes fadeInUp {
            from {
                opacity: 0;
                transform: translateY(16px);
            }
            to {
                opacity: 1;
                transform: translateY(0);
            }
        }
    `;
    document.head.appendChild(styleSheet);

    // Initial Load
    loadNotes();
});
