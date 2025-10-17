// =============================================
// 🚀 SMART EVENT MANAGEMENT SYSTEM
// =============================================
// A comprehensive event management platform that handles:
// - Participant registration (solo & team)
// - Attendance tracking with QR codes
// - Certificate generation
// - Event creation and management
// - User authentication and admin controls
// =============================================

// =============================================
// 📦 DATA STORAGE MANAGER
// =============================================
// Handles all data persistence with graceful fallback
// Works with both local storage and API when available
const dataStorage = {
    /**
     * Safely load data from local storage
     * @param {string} key - Storage key
     * @param {any} defaultValue - Fallback value if key doesn't exist
     * @returns {any} Parsed data or default value
     */
    loadData(key, defaultValue = null) {
        try {
            const storedData = localStorage.getItem(key);
            return storedData ? JSON.parse(storedData) : defaultValue;
        } catch (error) {
            console.warn('⚠️ Failed to load data from storage:', error.message);
            return defaultValue;
        }
    },
    
    /**
     * Safely save data to local storage
     * @param {string} key - Storage key
     * @param {any} data - Data to save
     * @returns {boolean} Success status
     */
    saveData(key, data) {
        try {
            localStorage.setItem(key, JSON.stringify(data));
            return true;
        } catch (error) {
            console.error('❌ Failed to save data to storage:', error.message);
            return false;
        }
    }
};

// =============================================
// 🌐 API COMMUNICATION MANAGER
// =============================================
// Handles all server communication with intelligent fallback
// Automatically switches to local storage when server is unavailable
const serverAPI = {
    // Determine the correct API base URL based on environment
    baseURL: (typeof location !== 'undefined' && location.protocol.startsWith('http')
        ? ''  // Production: use relative URLs
        : 'http://localhost:3000') + '/api',  // Development: use localhost
    
    // Track server health status
    isServerAvailable: true,
    
    /**
     * Check if the server is responding
     * @returns {Promise<boolean>} Server health status
     */
    async checkServerHealth() {
        try {
            console.log('🔍 Checking server health at:', `${this.baseURL}/health`);
            const response = await fetch(`${this.baseURL}/health`);
            this.isServerAvailable = response.ok;
            console.log('✅ Server health check result:', this.isServerAvailable);
            return this.isServerAvailable;
        } catch (error) {
            console.warn('❌ Server health check failed:', error.message);
            this.isServerAvailable = false;
            return false;
        }
    },
    
    /**
     * Fetch data from server
     * @param {string} endpoint - API endpoint path
     * @returns {Promise<any|null>} Server response or null if failed
     */
    async fetchFromServer(endpoint) {
        console.log('🌐 Fetching from server:', `${this.baseURL}${endpoint}`, 'Server available:', this.isServerAvailable);
        
        if (!this.isServerAvailable) {
            console.log('⚠️ Server marked as unavailable, skipping API call');
            return null;
        }
        
        try {
            const response = await fetch(`${this.baseURL}${endpoint}`);
            if (!response.ok) throw new Error(`Server responded with ${response.status}`);
            const data = await response.json();
            console.log('✅ Server data received:', data);
            return data;
        } catch (error) {
            console.warn('⚠️ Server request failed, using local storage:', error.message);
            this.isServerAvailable = false; // Mark server as unavailable
            return null; // Signal to use local storage fallback
        }
    },
    
    /**
     * Send data to server (POST, PUT, DELETE)
     * @param {string} endpoint - API endpoint path
     * @param {string} method - HTTP method
     * @param {any} data - Data to send
     * @returns {Promise<any|null>} Server response or null if failed
     */
    async sendToServer(endpoint, method, data) {
        if (!this.isServerAvailable) return null;
        
        try {
            const requestOptions = { 
                method, 
                headers: { 'Content-Type': 'application/json' } 
            };
            
            // Only include body for methods that support it
            if (data !== undefined && data !== null && 
                method !== 'GET' && method !== 'HEAD') {
                requestOptions.body = JSON.stringify(data);
            }
            
            const response = await fetch(`${this.baseURL}${endpoint}`, requestOptions);
            if (!response.ok) throw new Error(`Server responded with ${response.status}`);
            
            const responseText = await response.text();
            if (!responseText) return null; // Handle empty responses (204)
            
            try { 
                return JSON.parse(responseText); 
            } catch { 
                return null; 
            }
        } catch (error) {
            console.warn('⚠️ Server request failed, using local storage:', error.message);
            return null;
        }
    }
};

// =============================================
// 🏠 APPLICATION STATE MANAGER
// =============================================
// Centralized state management for the entire application
// All data is automatically persisted to local storage
const applicationState = {
    // 🎯 Event Configuration
    eventSettings: dataStorage.loadData('ems.settings', {
        eventName: 'Tech Conference 2025',
        eventDate: '', // No date display
        minTeamSize: 2,
        maxTeamSize: 5
    }), 
    
    // 👥 Participant Management
    registeredParticipants: dataStorage.loadData('ems.participants', []),
    
    // 🔐 User Authentication & Management
    userAccounts: dataStorage.loadData('ems.users', []),
    currentUserSession: dataStorage.loadData('ems.session', null),
    
    // 🎨 User Interface State
    currentTheme: dataStorage.loadData('ems.theme', 'light'),
    currentlyEditingParticipantId: null,
    currentlyEditingEventId: null,
    
    // 📅 Event Management
    allEvents: dataStorage.loadData('ems.events', [])
};

// =============================================
// 🛠️ UTILITY FUNCTIONS
// =============================================
// Helper functions used throughout the application

/**
 * Generate a unique identifier for any entity
 * @param {string} entityType - Type of entity (e.g., 'user', 'event', 'participant')
 * @returns {string} Unique ID in format: entityType_timestamp_randomString
 */
function createUniqueId(entityType = 'item') {
    const timestamp = Date.now();
    const randomString = Math.random().toString(36).slice(2, 9);
    return `${entityType}_${timestamp}_${randomString}`;
}

/**
 * Simple password hashing for demo purposes
 * ⚠️ Note: This is NOT secure for production use
 * @param {string} plainTextPassword - User's password
 * @returns {string} Base64 encoded password
 */
function encodePassword(plainTextPassword) {
    return btoa(unescape(encodeURIComponent(plainTextPassword)));
}

/**
 * Verify if a password matches its hash
 * @param {string} plainTextPassword - Password to verify
 * @param {string} hashedPassword - Stored password hash
 * @returns {boolean} True if passwords match
 */
function verifyPasswordMatch(plainTextPassword, hashedPassword) {
    return encodePassword(plainTextPassword) === hashedPassword;
}

/**
 * Find a user account by email address
 * @param {string} emailAddress - Email to search for
 * @returns {Object|null} User object or null if not found
 */
function findUserByEmail(emailAddress) {
    return applicationState.userAccounts.find(user => 
        user.email.toLowerCase() === emailAddress.toLowerCase()
    );
}

/**
 * Save all application state to local storage
 * This ensures data persistence across browser sessions
 */
function persistAllDataToStorage() {
    dataStorage.saveData('ems.settings', applicationState.eventSettings);
    dataStorage.saveData('ems.participants', applicationState.registeredParticipants);
    dataStorage.saveData('ems.users', applicationState.userAccounts);
    dataStorage.saveData('ems.session', applicationState.currentUserSession);
    dataStorage.saveData('ems.theme', applicationState.currentTheme);
    dataStorage.saveData('ems.events', applicationState.allEvents);
}

// =============================================
// 📅 EVENT MANAGEMENT SYSTEM
// =============================================
// Handles all event-related operations including:
// - Creating and editing events
// - Displaying event lists and categories
// - Event filtering and sorting

/**
 * Get all events from storage
 * @returns {Array} Array of all events
 */
function getAllEventsFromStorage() {
    return dataStorage.loadData('ems.events', []);
}

/**
 * Save events array to storage
 * @param {Array} eventsArray - Array of events to save
 */
function saveEventsToStorage(eventsArray) {
    dataStorage.saveData('ems.events', eventsArray);
}

/**
 * Render events in a specific section container
 * @param {Array} eventsList - Array of events to display
 * @param {string} containerElementId - ID of the container element
 */
function displayEventsInSection(eventsList, containerElementId) {
    const sectionContainer = document.getElementById(containerElementId);
    if (!sectionContainer) {
        console.warn('⚠️ Event section container not found:', containerElementId);
        return;
    }
    
    // Clear existing event cards while preserving the header
    const existingEventCards = sectionContainer.querySelectorAll('.event-card');
    existingEventCards.forEach(card => card.remove());
    
    // Update the event count display
    const countDisplayElement = sectionContainer.querySelector('.event-count');
    if (countDisplayElement) {
        const eventCount = eventsList.length;
        countDisplayElement.textContent = `${eventCount} event${eventCount !== 1 ? 's' : ''}`;
    }
    
    // Handle empty events list
    if (eventsList.length === 0) {
        const emptyStateMessage = document.createElement('div');
        emptyStateMessage.className = 'muted';
        emptyStateMessage.textContent = 'No events in this section.';
        sectionContainer.appendChild(emptyStateMessage);
        return;
    }
    
    // Display first 3 events as preview
    const previewEvents = eventsList.slice(0, 3);
    previewEvents.forEach((event, index) => {
        const eventCard = document.createElement('div');
        eventCard.className = 'event-card';
        eventCard.innerHTML = `
            <strong>${index + 1}. [${event.category || 'General'}]</strong> 
            ${event.title}<br>
            ${event.description || ''}
        `;
        sectionContainer.appendChild(eventCard);
    });
    
    // Show "View All" link if there are more events
    if (eventsList.length > 3) {
        const viewAllLink = document.createElement('div');
        viewAllLink.className = 'event-card view-all';
        viewAllLink.innerHTML = `<em>... and ${eventsList.length - 3} more events</em>`;
        sectionContainer.appendChild(viewAllLink);
    }
}

/**
 * Display all event sections with filtered events
 * Updates the UI with events organized by status and category
 */
function refreshAllEventSections() {
    const allEvents = getAllEventsFromStorage();
    
    // 📊 Filter events by status
    const ongoingEvents = allEvents.filter(event => event.status === 'ongoing');
    const upcomingEvents = allEvents.filter(event => event.status === 'upcoming');
    const completedEvents = allEvents.filter(event => event.status === 'completed');
    
    // 🏷️ Filter events by category
    const conferenceEvents = allEvents.filter(event => event.category === 'Conference');
    const weddingEvents = allEvents.filter(event => event.category === 'Wedding');
    const concertEvents = allEvents.filter(event => event.category === 'Concert');
    const sportsEvents = allEvents.filter(event => event.category === 'Sports');
    const mediaEvents = allEvents.filter(event => event.category === 'Media');
    
    // 🎨 Update all section displays
    displayEventsInSection(ongoingEvents, 'ongoingEvents');
    displayEventsInSection(upcomingEvents, 'upcomingEvents');
    displayEventsInSection(completedEvents, 'completedEvents');
    displayEventsInSection(conferenceEvents, 'conferences');
    displayEventsInSection(weddingEvents, 'weddings');
    displayEventsInSection(concertEvents, 'concerts');
    displayEventsInSection(sportsEvents, 'sportingEvents');
    displayEventsInSection(mediaEvents, 'mediaEvents');
}

/**
 * Open a detailed event page modal for a specific event type/category
 * @param {string} eventType - Type of events to display
 * @param {string} eventCategory - Category filter (status or type)
 */
function openDetailedEventPage(eventType, eventCategory) {
    // Create modal container
    const eventModal = document.createElement('div');
    eventModal.className = 'modal-backdrop';
    eventModal.innerHTML = `
        <div class="modal-card event-page-modal">
            <div class="row between">
                <div class="fw-600">${eventType} Events</div>
                <button class="btn" onclick="this.closest('.modal-backdrop').remove()">Close</button>
            </div>
            <div class="event-page-content">
                <div class="event-page-header">
                    <h3>${eventType} Events</h3>
                    <p class="muted">All ${eventType.toLowerCase()} events in your system</p>
                </div>
                <div class="event-page-grid" id="eventPageGrid"></div>
            </div>
        </div>
    `;
    
    document.body.appendChild(eventModal);
    
    // Load and filter events
    const allEvents = getAllEventsFromStorage();
    let filteredEvents = [];
    
    if (eventCategory === 'status') {
        filteredEvents = allEvents.filter(event => event.status === eventType.toLowerCase());
    } else if (eventCategory === 'type') {
        filteredEvents = allEvents.filter(event => event.category === eventType);
    }
    
    const eventsGrid = document.getElementById('eventPageGrid');
    eventsGrid.innerHTML = '';
    
    // Handle empty results
    if (filteredEvents.length === 0) {
        eventsGrid.innerHTML = '<div class="muted text-center">No events found in this category.</div>';
        return;
    }
    
    // Display filtered events
    filteredEvents.forEach((event, index) => {
        const eventCard = document.createElement('div');
        eventCard.className = 'event-card detailed';
        eventCard.innerHTML = `
            <div class="event-head">
                <div>
                    <div class="evt-title">${event.title}</div>
                    <div class="evt-sub">${event.location || ''} • ${event.category || 'General'}</div>
                </div>
                <span class="badge ${event.status}">${event.status}</span>
            </div>
            <div class="evt-desc">${event.description || ''}</div>
            <div class="evt-meta">
                ${event.startDate ? new Date(event.startDate).toLocaleDateString() : ''}
                ${event.endDate ? ' - ' + new Date(event.endDate).toLocaleDateString() : ''}
            </div>
            <div class="row mt-2">
                <button class="btn" onclick="editEvent('${event.id || event._id}')">Edit</button>
                <button class="btn danger" onclick="deleteEvent('${event.id || event._id}')">Delete</button>
            </div>
        `;
        eventsGrid.appendChild(eventCard);
    });
}

/**
 * Handle clicks on event section containers
 * Opens detailed view for the selected event type/category
 * @param {Event} clickEvent - Click event object
 */
function handleEventSectionClick(clickEvent) {
    const clickedSection = clickEvent.currentTarget;
    const eventType = clickedSection.dataset.eventType;
    const eventCategory = clickedSection.dataset.eventCategory;
    
    if (eventType && eventCategory) {
        openDetailedEventPage(eventType, eventCategory);
    }
}

/**
 * Edit an existing event by populating the event modal
 * @param {string} eventId - ID of the event to edit
 */
function editEvent(eventId) {
    // Find the event in our data
    const eventToEdit = applicationState.allEvents.find(event => (event.id || event._id) === eventId);
    if (!eventToEdit) {
        console.warn('⚠️ Event not found:', eventId);
        return;
    }
    
    // Open the event modal and populate it with existing data
    openEventModal();
    document.getElementById('evTitle').value = eventToEdit.title || '';
    document.getElementById('evLocation').value = eventToEdit.location || '';
    document.getElementById('evCategory').value = eventToEdit.category || '';
    document.getElementById('evStatusInput').value = eventToEdit.status || 'upcoming';
    document.getElementById('evStart').value = eventToEdit.startDate || '';
    document.getElementById('evEnd').value = eventToEdit.endDate || '';
    document.getElementById('evDesc').value = eventToEdit.description || '';
    
    // Store the event ID for updating
    applicationState.currentlyEditingEventId = eventId;
}

/**
 * Delete an event after user confirmation
 * @param {string} eventId - ID of the event to delete
 */
function deleteEvent(eventId) {
    if (!confirm('Are you sure you want to delete this event?')) {
        return;
    }
    
    // Remove from application state
    applicationState.allEvents = applicationState.allEvents.filter(event => (event.id || event._id) !== eventId);
    persistAllDataToStorage();
    
    // Try to delete from server
    serverAPI.sendToServer(`/events/${eventId}`, 'DELETE');
    
    // Refresh all displays
    renderEventsGrid();
    refreshAllEventSections();
    
    // Close any open modals
    const openModal = document.querySelector('.modal-backdrop');
    if (openModal) {
        openModal.remove();
    }
    
    alert('✅ Event deleted successfully!');
}

/**
 * Render the main events grid with filtering and sorting
 * Displays all events in the main events tab
 */
function renderEventsGrid() {
    const eventsGrid = document.getElementById('eventsGrid');
    if (!eventsGrid) {
        console.warn('⚠️ Events grid container not found');
        return;
    }
    
    // Get filter and sort values
    const statusFilter = document.getElementById('evStatus')?.value || '';
    const sortOrder = document.getElementById('evSort')?.value || 'desc';

    // Start with all events
    let eventsToDisplay = Array.isArray(applicationState.allEvents) ? [...applicationState.allEvents] : [];
    
    // Apply status filter
    if (statusFilter) {
        eventsToDisplay = eventsToDisplay.filter(event => event.status === statusFilter);
    }
    
    // Sort events by start date
    eventsToDisplay.sort((eventA, eventB) => {
        const dateA = new Date(eventA.startDate);
        const dateB = new Date(eventB.startDate);
        return sortOrder === 'asc' ? dateA - dateB : dateB - dateA;
    });

    // Clear existing content
    eventsGrid.innerHTML = '';
    
    // Render each event
    eventsToDisplay.forEach(event => {
        const eventCard = document.createElement('div');
        eventCard.className = 'event-card';
        eventCard.innerHTML = `
            <div class="event-head">
              <div>
                <div class="evt-title">${event.title}</div>
                <div class="evt-sub">${event.location || ''} • ${event.category || ''}</div>
              </div>
              <span class="badge ${event.status}">${event.status}</span>
            </div>
            <div class="evt-desc">${event.description || ''}</div>
            <div class="evt-meta">
                ${event.startDate ? new Date(event.startDate).toLocaleDateString() : ''}
                ${event.endDate ? ' - ' + new Date(event.endDate).toLocaleDateString() : ''}
            </div>
            <div class="row">
              <button class="btn" data-ev="delete" data-id="${event._id || event.id}">Delete</button>
            </div>
        `;
        eventsGrid.appendChild(eventCard);
    });
}

/**
 * Refresh events data from the server
 * Falls back to local storage if server is unavailable
 */
async function refreshEventsFromServer() {
    const serverEvents = await serverAPI.fetchFromServer('/events');
    if (Array.isArray(serverEvents)) {
        applicationState.allEvents = serverEvents;
        persistAllDataToStorage();
    }
    renderEventsGrid();
}

/**
 * Open the event creation/editing modal
 * Clears form and prepares for new event creation
 */
function openEventModal() { 
    document.getElementById('evModal').classList.remove('hidden'); 
    
    // Clear all form fields
    document.getElementById('evTitle').value = '';
    document.getElementById('evLocation').value = '';
    document.getElementById('evCategory').value = '';
    document.getElementById('evStatusInput').value = 'upcoming';
    document.getElementById('evStart').value = '';
    document.getElementById('evEnd').value = '';
    document.getElementById('evDesc').value = '';
    
    // Reset editing state
    applicationState.currentlyEditingEventId = null;
}

/**
 * Close the event creation/editing modal
 * Resets editing state
 */
function closeEventModal() { 
    document.getElementById('evModal').classList.add('hidden'); 
    applicationState.currentlyEditingEventId = null;
}

/**
 * Save event data (create new or update existing)
 * Handles both server and local storage persistence
 */
async function saveEvent() {
    // Collect form data
    const eventData = {
        title: document.getElementById('evTitle').value.trim(),
        location: document.getElementById('evLocation').value.trim(),
        category: document.getElementById('evCategory').value.trim() || 'General',
        status: document.getElementById('evStatusInput').value,
        startDate: document.getElementById('evStart').value,
        endDate: document.getElementById('evEnd').value,
        description: document.getElementById('evDesc').value.trim()
    };
    
    // Validate required fields
    if (!eventData.title || !eventData.startDate) { 
        alert('⚠️ Title and Start Date are required fields');
        return; 
    }
    
    // Check if we're editing an existing event
    if (applicationState.currentlyEditingEventId) {
        // Update existing event
        const eventIndex = applicationState.allEvents.findIndex(event => 
            (event.id || event._id) === applicationState.currentlyEditingEventId
        );
        
        if (eventIndex !== -1) {
            eventData.id = applicationState.currentlyEditingEventId;
            applicationState.allEvents[eventIndex] = { 
                ...applicationState.allEvents[eventIndex], 
                ...eventData 
            };
        }
        
        // Try to update on server
        await serverAPI.sendToServer(`/events/${applicationState.currentlyEditingEventId}`, 'PUT', eventData);
        applicationState.currentlyEditingEventId = null;
    } else {
        // Create new event
        const serverResponse = await serverAPI.sendToServer('/events', 'POST', eventData);
        
        if (serverResponse) {
            // Server created the event successfully
            applicationState.allEvents.unshift(serverResponse);
        } else {
            // Fallback to local storage
            eventData.id = createUniqueId('event');
            applicationState.allEvents.unshift(eventData);
        }
    }
    
    // Persist all data and refresh UI
    persistAllDataToStorage();
    closeEventModal();
    renderEventsGrid();
    refreshAllEventSections();
}

/**
 * Set up event-related UI interactions
 * Connects buttons and form elements to their respective functions
 */
function setupEventUIInteractions() {
    // Get UI elements
    const newEventButton = document.getElementById('evNew');
    const closeEventButton = document.getElementById('evClose');
    const saveEventButton = document.getElementById('evSave');
    const statusFilterSelect = document.getElementById('evStatus');
    const sortOrderSelect = document.getElementById('evSort');
    const eventsGrid = document.getElementById('eventsGrid');
    
    // Connect event handlers
    if (newEventButton) {
        newEventButton.addEventListener('click', openEventModal);
    }
    
    if (closeEventButton) {
        closeEventButton.addEventListener('click', closeEventModal);
    }
    
    if (saveEventButton) {
        saveEventButton.addEventListener('click', saveEvent);
    }
    
    if (statusFilterSelect) {
        statusFilterSelect.addEventListener('change', renderEventsGrid);
    }
    
    if (sortOrderSelect) {
        sortOrderSelect.addEventListener('change', renderEventsGrid);
    }
    
    // Handle grid actions (delete, etc.)
    if (eventsGrid) {
        eventsGrid.addEventListener('click', async (clickEvent) => {
            const actionButton = clickEvent.target.closest('button[data-ev]');
            if (!actionButton) return;
            
            const eventId = actionButton.dataset.id;
            const action = actionButton.dataset.ev;
            
            if (action === 'delete') {
                if (confirm('Are you sure you want to delete this event?')) {
                    // Try to delete from server
                    await serverAPI.sendToServer(`/events/${eventId}`, 'DELETE');
                    
                    // Remove from local state
                    applicationState.allEvents = applicationState.allEvents.filter(event => 
                        (event._id || event.id) !== eventId
                    );
                    
                    // Persist changes and refresh UI
                    persistAllDataToStorage();
                    renderEventsGrid();
                }
            }
        });
    }
}


// =============================================
// 🔐 AUTHENTICATION SYSTEM
// =============================================
// Handles user registration, login, and session management

/**
 * Register a new user account
 * Creates account either on server or locally
 */
async function registerNewUser() {
    // Collect form data
    const userName = document.getElementById('suName').value.trim();
    const userEmail = document.getElementById('suEmail').value.trim();
    const userPassword = document.getElementById('suPassword').value;
    const userRole = document.getElementById('suRole').value;

    // Validate required fields
    if (!userName || !userEmail || !userPassword) {
        alert('⚠️ Please fill in all required fields.');
        return;
    }

    // Check if user already exists
    if (findUserByEmail(userEmail)) {
        alert('❌ An account with this email already exists.');
        return;
    }

    // Create new user object
    const newUserAccount = {
        id: createUniqueId('user'),
        name: userName,
        email: userEmail,
        password: encodePassword(userPassword),
        role: userRole,
        createdAt: new Date().toISOString()
    };
    
    // Try to create account on server first
    const serverUser = await serverAPI.sendToServer('/auth/signup', 'POST', { 
        name: userName, 
        email: userEmail, 
        password: userPassword, 
        role: userRole 
    });
    
    if (!serverUser) {
        // Server unavailable, use local storage
        applicationState.userAccounts.push(newUserAccount);
        applicationState.currentUserSession = { 
            id: newUserAccount.id, 
            email: newUserAccount.email, 
            name: newUserAccount.name, 
            role: newUserAccount.role 
        };
        persistAllDataToStorage();
    } else {
        // Server created account successfully
        applicationState.currentUserSession = { 
            id: serverUser.id, 
            email: serverUser.email, 
            name: serverUser.name, 
            role: serverUser.role 
        };
        persistAllDataToStorage();
    }
    
    updateAuthenticationUI();
    alert(`🎉 Welcome ${userName}! Your account has been created successfully.`);
    switchToTab('home');
}

/**
 * Authenticate user login
 * Tries server authentication first, falls back to local verification
 */
async function authenticateUser() {
    const userEmail = document.getElementById('loginEmail').value.trim();
    const userPassword = document.getElementById('loginPassword').value;

    if (!userEmail || !userPassword) {
        alert('⚠️ Please enter both email and password.');
        return;
    }

    // Try server authentication first
    const serverUser = await serverAPI.sendToServer('/auth/login', 'POST', { 
        email: userEmail, 
        password: userPassword 
    });
    
    if (serverUser) {
        // Server authentication successful
        applicationState.currentUserSession = { 
            id: serverUser.id, 
            email: serverUser.email, 
            name: serverUser.name, 
            role: serverUser.role 
        };
    } else {
        // Fallback to local authentication
        const localUser = findUserByEmail(userEmail);
        if (!localUser || !verifyPasswordMatch(userPassword, localUser.password)) {
            alert('❌ Invalid email or password. Please try again.');
            return;
        }
        applicationState.currentUserSession = { 
            id: localUser.id, 
            email: localUser.email, 
            name: localUser.name, 
            role: localUser.role 
        };
    }
    
    persistAllDataToStorage();
    updateAuthenticationUI();
    alert(`🎉 Welcome back, ${applicationState.currentUserSession.name}!`);
    switchToTab('home');
}

/**
 * Log out the current user
 * Clears session and returns to home page
 */
function logOutUser() {
    if (!confirm('Are you sure you want to logout?')) {
        return;
    }
    
    applicationState.currentUserSession = null;
    persistAllDataToStorage();
    updateAuthenticationUI();
    switchToTab('home');
    alert('✅ You have been logged out successfully.');
}

/**
 * Update UI elements based on authentication state
 * Shows/hides appropriate buttons and user information
 */
function updateAuthenticationUI() {
    // Get UI elements
    const userBadge = document.getElementById('userBadge');
    const userChip = document.getElementById('userChip');
    const userChipAvatar = document.getElementById('userChipAvatar');
    const logoutButton = document.getElementById('logoutBtn');
    const profileButton = document.getElementById('openPfp');
    const loginTab = document.getElementById('loginTab');
    const signupTab = document.getElementById('signupTab');
    const adminTab = document.getElementById('adminTab');

    if (applicationState.currentUserSession) {
        // User is logged in - show authenticated UI
        userBadge.textContent = `${applicationState.currentUserSession.name} (${applicationState.currentUserSession.role})`;
        userChip.classList.remove('hidden');
        logoutButton.classList.remove('hidden');
        profileButton.classList.remove('hidden');
        loginTab.classList.add('hidden');
        signupTab.classList.add('hidden');
        
        // Load and display user avatar
        const userAvatar = dataStorage.loadData('ems.avatar', null);
        if (userAvatar) {
            userChipAvatar.src = userAvatar;
            userChipAvatar.style.display = 'block';
        } else {
            userChipAvatar.style.display = 'none';
        }
        
        // Show admin tab only for admin users
        if (applicationState.currentUserSession.role === 'admin') {
            adminTab.classList.remove('hidden');
        } else {
            adminTab.classList.add('hidden');
        }
    } else {
        // User is not logged in - show public UI
        userChip.classList.add('hidden');
        logoutButton.classList.add('hidden');
        profileButton.classList.add('hidden');
        loginTab.classList.remove('hidden');
        signupTab.classList.remove('hidden');
        adminTab.classList.add('hidden');
    }
}

// =============================================
// 👥 PARTICIPANT MANAGEMENT SYSTEM
// =============================================
// Handles registration of both individual and team participants
// Includes form validation and data persistence

/**
 * Toggle between solo and team registration forms
 * Shows/hides appropriate form sections based on selection
 */
function toggleRegistrationType() {
    const selectedType = document.querySelector('input[name="regType"]:checked').value;
    document.getElementById('soloFields').classList.toggle('hidden', selectedType !== 'solo');
    document.getElementById('teamFields').classList.toggle('hidden', selectedType !== 'team');
    document.getElementById('teamMembers').classList.toggle('hidden', selectedType !== 'team');
}

/**
 * Add a new team member input row to the form
 * Creates input fields for name, email, and phone
 */
function addTeamMemberInputRow() {
    const membersContainer = document.getElementById('teamMembersList');
    const memberRow = document.createElement('div');
    memberRow.className = 'grid';
    memberRow.innerHTML = `
        <div class="field">
            <label>Member Name</label>
            <input type="text" class="tm-name" placeholder="Full name" />
        </div>
        <div class="field">
            <label>Email</label>
            <input type="email" class="tm-email" placeholder="email@example.com" />
        </div>
        <div class="field">
            <label>Phone</label>
            <input type="tel" class="tm-phone" placeholder="Phone number" />
        </div>
    `;
    membersContainer.appendChild(memberRow);
}

/**
 * Set the number of team member input rows
 * @param {number} teamSize - Number of team members to create input rows for
 */
function createTeamMemberInputRows(teamSize) {
    const membersContainer = document.getElementById('teamMembersList');
    membersContainer.innerHTML = '';
    
    for (let i = 0; i < teamSize; i++) {
        addTeamMemberInputRow();
    }
}

/**
 * Read and parse the registration form data
 * @returns {Object} Participant data object
 */
function readRegistrationFormData() {
    const registrationType = document.querySelector('input[name="regType"]:checked').value;
    
    if (registrationType === 'solo') {
        // Solo participant registration
        return {
            id: createUniqueId('participant'),
            type: 'solo',
            name: document.getElementById('soloName').value.trim(),
            email: document.getElementById('soloEmail').value.trim(),
            phone: document.getElementById('soloPhone').value.trim(),
            teamName: '',
            members: [],
            present: false,
            registeredAt: new Date().toISOString()
        };
    } else {
        // Team registration
        const teamName = document.getElementById('teamName').value.trim();
        const teamEmail = document.getElementById('teamEmail').value.trim();
        const teamPhone = document.getElementById('teamPhone').value.trim();
        
        // Collect team member data
        const teamMembers = Array.from(document.querySelectorAll('#teamMembersList .grid')).map(row => ({
            name: row.querySelector('.tm-name').value.trim(),
            email: row.querySelector('.tm-email').value.trim(),
            phone: row.querySelector('.tm-phone').value.trim()
        })).filter(member => member.name); // Only include members with names

        return {
            id: createUniqueId('team'),
            type: 'team',
            name: '',
            email: teamEmail,
            phone: teamPhone,
            teamName,
            members: teamMembers,
            present: false,
            registeredAt: new Date().toISOString()
        };
    }
}

/**
 * Validate participant registration data
 * @param {Object} participantData - Participant data to validate
 * @returns {boolean} True if valid, false otherwise
 */
function validateParticipantData(participantData) {
    if (participantData.type === 'solo') {
        // Solo participant must have a name
        return participantData.name.length > 0;
    } else {
        // Team must have team name and valid member count
        if (!participantData.teamName) return false;
        
        const memberCount = participantData.members.filter(member => member.name).length;
        return memberCount >= applicationState.eventSettings.minTeamSize && 
               memberCount <= applicationState.eventSettings.maxTeamSize;
    }
}

/**
 * Submit participant registration form
 * Handles both new registrations and updates
 * @param {Event} formEvent - Form submit event
 */
async function submitParticipantRegistration(formEvent) {
    formEvent.preventDefault();
    
    const participantData = readRegistrationFormData();
    if (!validateParticipantData(participantData)) {
        alert('⚠️ Please fill all required fields and ensure team size limits are respected.');
        return;
    }

    if (applicationState.currentlyEditingParticipantId) {
        // Update existing participant
        const participantIndex = applicationState.registeredParticipants.findIndex(participant => 
            participant.id === applicationState.currentlyEditingParticipantId
        );
        
        if (participantIndex !== -1) {
            participantData.id = applicationState.currentlyEditingParticipantId;
            participantData.present = applicationState.registeredParticipants[participantIndex].present; // Preserve attendance status
            applicationState.registeredParticipants[participantIndex] = participantData;
        }
        
        // Try to update on server
        await serverAPI.sendToServer(`/participants/${applicationState.currentlyEditingParticipantId}`, 'PUT', mapToApiFormat(participantData));
        applicationState.currentlyEditingParticipantId = null;
        document.getElementById('saveBtn').textContent = 'Save Registration';
    } else {
        // Add new participant
        const serverResponse = await serverAPI.sendToServer('/participants', 'POST', mapToApiFormat(participantData));
        if (serverResponse && serverResponse._id) {
            participantData.id = serverResponse._id;
        }
        applicationState.registeredParticipants.push(participantData);
    }

    persistAllDataToStorage();
    document.getElementById('regForm').reset();
    toggleRegistrationType();
    createTeamMemberInputRows(applicationState.eventSettings.minTeamSize);
    
    alert(applicationState.currentlyEditingParticipantId ? 
        '✅ Registration updated successfully!' : 
        '✅ Registration saved successfully!');
}

// =============================================
// 📋 ATTENDANCE MANAGEMENT SYSTEM
// =============================================
// Handles participant attendance tracking and management

/**
 * Render the attendance table with search and filtering
 * Displays all participants with their attendance status
 */
async function renderAttendanceTable() {
    const attendanceTableBody = document.getElementById('attBody');
    const searchQuery = document.getElementById('attSearch').value.toLowerCase();
    
    console.log('📋 Rendering attendance table...');
    console.log('📊 Current participants in state:', applicationState.registeredParticipants.length);
    
    // Try to sync with server first
    const serverParticipants = await serverAPI.fetchFromServer('/participants');
    console.log('🔄 Server participants received:', serverParticipants);
    
    if (Array.isArray(serverParticipants)) {
        console.log('✅ Updating participants from server data');
        applicationState.registeredParticipants = serverParticipants.map(mapFromApiFormat);
        persistAllDataToStorage();
        console.log('📊 Updated participants count:', applicationState.registeredParticipants.length);
    } else {
        console.log('⚠️ No server data, using local storage data');
    }

    // Filter participants based on search query
    const filteredParticipants = applicationState.registeredParticipants.filter(participant => {
        const searchText = participant.type === 'solo' 
            ? participant.name.toLowerCase()
            : `${participant.teamName} ${participant.members.map(member => member.name).join(' ')}`.toLowerCase();
        
        return searchText.includes(searchQuery);
    });

    // Clear existing table content
    attendanceTableBody.innerHTML = '';

    // Render each participant row
    filteredParticipants.forEach(participant => {
        const tableRow = document.createElement('tr');
        if (participant.present) {
            tableRow.classList.add('present');
        }

        const displayName = participant.type === 'solo' 
            ? participant.name 
            : `${participant.teamName} (${participant.members.length} members)`;

        const contactInfo = participant.email || participant.phone || '-';

        tableRow.innerHTML = `
            <td>${participant.type.toUpperCase()}</td>
            <td>${displayName}</td>
            <td>${contactInfo}</td>
            <td>${participant.present ? '✅ Present' : '❌ Absent'}</td>
            <td>
                <button class="btn ${participant.present ? 'success' : 'primary'}" 
                        data-action="toggle" data-id="${participant.id}">
                    ${participant.present ? 'Mark Absent' : 'Mark Present'}
                </button>
                <button class="btn" data-action="edit" data-id="${participant.id}">Edit</button>
                <button class="btn" data-action="qr" data-id="${participant.id}">QR</button>
                <button class="btn danger" data-action="delete" data-id="${participant.id}">Delete</button>
            </td>
        `;
        
        attendanceTableBody.appendChild(tableRow);
    });
}

/**
 * Handle attendance table button actions
 * @param {Event} clickEvent - Click event from attendance table
 */
function handleAttendanceTableAction(clickEvent) {
    const actionButton = clickEvent.target.closest('button[data-action]');
    if (!actionButton) return;

    const participantId = actionButton.dataset.id;
    const action = actionButton.dataset.action;
    const participant = applicationState.registeredParticipants.find(p => p.id === participantId);

    if (!participant) {
        console.warn('⚠️ Participant not found:', participantId);
        return;
    }

    switch (action) {
        case 'toggle':
            // Toggle attendance status
            participant.present = !participant.present;
            persistAllDataToStorage();
            renderAttendanceTable();
            // Try to persist to server
            serverAPI.sendToServer(`/participants/${participant.id}`, 'PUT', mapToApiFormat(participant));
            break;
            
        case 'edit':
            // Start editing participant
            startEditingParticipant(participant);
            break;
            
        case 'delete':
            // Delete participant
            if (confirm('Are you sure you want to delete this participant?')) {
                applicationState.registeredParticipants = applicationState.registeredParticipants.filter(p => p.id !== participantId);
                persistAllDataToStorage();
                renderAttendanceTable();
                // Try to delete from server
                serverAPI.sendToServer(`/participants/${participantId}`, 'DELETE');
            }
            break;
            
        case 'qr':
            // Show QR code for participant
            displayParticipantQRCode(participant);
            break;
    }
}

/**
 * Start editing a participant by populating the registration form
 * @param {Object} participant - Participant data to edit
 */
function startEditingParticipant(participant) {
    applicationState.currentlyEditingParticipantId = participant.id;
    switchToTab('register');

    if (participant.type === 'solo') {
        // Solo participant editing
        document.querySelector('input[name="regType"][value="solo"]').checked = true;
        toggleRegistrationType();
        document.getElementById('soloName').value = participant.name || '';
        document.getElementById('soloEmail').value = participant.email || '';
        document.getElementById('soloPhone').value = participant.phone || '';
    } else {
        // Team participant editing
        document.querySelector('input[name="regType"][value="team"]').checked = true;
        toggleRegistrationType();
        document.getElementById('teamName').value = participant.teamName || '';
        document.getElementById('teamEmail').value = participant.email || '';
        document.getElementById('teamPhone').value = participant.phone || '';
        
        // Calculate appropriate team size
        const memberCount = Math.max(
            applicationState.eventSettings.minTeamSize,
            Math.min(applicationState.eventSettings.maxTeamSize, participant.members.length || applicationState.eventSettings.minTeamSize)
        );
        
        createTeamMemberInputRows(memberCount);
        
        // Populate member data
        const memberRows = document.querySelectorAll('#teamMembersList .grid');
        participant.members.forEach((member, index) => {
            if (memberRows[index]) {
                memberRows[index].querySelector('.tm-name').value = member.name || '';
                memberRows[index].querySelector('.tm-email').value = member.email || '';
                memberRows[index].querySelector('.tm-phone').value = member.phone || '';
            }
        });
    }

    document.getElementById('saveBtn').textContent = 'Update Registration';
}

// =============================================
// 📱 QR CODE SYSTEM
// =============================================
// Handles QR code generation and scanning for participant check-in

/**
 * Generate QR code data for a participant
 * @param {Object} participant - Participant data
 * @returns {string} JSON string for QR code
 */
function generateParticipantQRData(participant) {
    return JSON.stringify({
        id: participant.id,
        type: participant.type,
        name: participant.type === 'solo' ? participant.name : participant.teamName,
        event: applicationState.eventSettings.eventName
    });
}

/**
 * Display QR code modal for a participant
 * @param {Object} participant - Participant data
 */
function displayParticipantQRCode(participant) {
    const qrModal = document.getElementById('qrModal');
    const qrCodeContainer = document.getElementById('qrBox');
    const qrLabel = document.getElementById('qrLabel');
    
    // Clear previous QR code
    qrCodeContainer.innerHTML = '';
    qrLabel.textContent = participant.type === 'solo' ? participant.name : participant.teamName;
    
    // Generate new QR code
    new QRCode(qrCodeContainer, {
        text: generateParticipantQRData(participant),
        width: 200,
        height: 200,
        colorDark: '#000000',
        colorLight: '#ffffff',
        correctLevel: QRCode.CorrectLevel.H
    });
    
    qrModal.classList.remove('hidden');
}

/**
 * Close the QR code modal
 */
function closeQRCodeModal() {
    document.getElementById('qrModal').classList.add('hidden');
}

/**
 * Process scanned QR code data for participant check-in
 * Allows manual entry of QR code data
 */
function processScannedQRCode() {
    const qrData = prompt('Paste the scanned QR code data here:');
    if (!qrData) return;

    try {
        const scannedData = JSON.parse(qrData);
        const participant = applicationState.registeredParticipants.find(p => p.id === scannedData.id);
        
        if (participant) {
            participant.present = true;
            persistAllDataToStorage();
            renderAttendanceTable();
            alert(`✅ ${participant.type === 'solo' ? participant.name : participant.teamName} has been checked in!`);
            switchToTab('attendance');
        } else {
            alert('❌ No matching participant found.');
        }
    } catch (error) {
        alert('❌ Invalid QR code data. Please try again.');
    }
}

// =============================================
// 🏆 CERTIFICATE SYSTEM
// =============================================
// Handles certificate generation and printing for participants

/**
 * Render participants list with checkboxes for certificate selection
 * Displays all participants with selection options
 */
function renderCertificateSelectionList() {
    const certificateListContainer = document.getElementById("certList");
    certificateListContainer.innerHTML = ""; // Clear current list
    
    applicationState.registeredParticipants.forEach(participant => {
        const participantLabel = participant.type === "solo" ? participant.name : participant.teamName;
        const participantDiv = document.createElement("div");
        participantDiv.className = "flex";
        participantDiv.innerHTML = `
            <label>
                <input type="checkbox" class="cert-check" data-id="${participant.id}" />
                <span>${participant.type.toUpperCase()} - ${participantLabel}</span>
            </label>
        `;
        certificateListContainer.appendChild(participantDiv);
    });
}
  
/**
 * Create certificate HTML element for a participant
 * @param {Object} participant - Participant data
 * @returns {HTMLElement} Certificate element
 */
function createParticipantCertificate(participant) {
    const participantName = participant.type === "solo" ? participant.name : participant.teamName;
    const teamMembersList = participant.type === "team"
        ? `<div class="text-muted mt-2">Team Members: ${participant.members.map(member => member.name).join(", ")}</div>`
        : "";
  
    const certificateElement = document.createElement("div");
    certificateElement.className = "certificate";
    certificateElement.innerHTML = `
        <div class="cert-title">Certificate of Participation</div>
        <div class="text-muted">${applicationState.eventSettings.eventName}</div>
        <div class="text-muted">${applicationState.eventSettings.eventDate}</div>
        <div class="cert-line">This certificate is awarded to</div>
        <div class="cert-name">${participantName}</div>
        ${teamMembersList}
        <div class="mt-3">In recognition of their participation in the event.</div>
        <div class="mt-3 text-muted">${new Date().toLocaleDateString()}</div>
    `;
    return certificateElement;
}
  
/**
 * Print certificates for selected participants
 * Opens a print dialog with the selected certificates
 */
function printSelectedCertificates() {
    const selectedParticipantIds = Array.from(document.querySelectorAll(".cert-check:checked")).map(checkbox => checkbox.dataset.id);
    if (selectedParticipantIds.length === 0) {
        alert("⚠️ Please select at least one participant to generate certificates.");
        return;
    }
  
    const printArea = document.getElementById("printArea");
    printArea.innerHTML = ""; // Clear previous content
  
    // Generate certificates for selected participants
    selectedParticipantIds.forEach(participantId => {
        const participant = applicationState.registeredParticipants.find(p => p.id === participantId);
        if (participant) {
            const certificateElement = createParticipantCertificate(participant);
            printArea.appendChild(certificateElement);
        }
    });
  
    // Open print window with the certificates content
    const printWindow = window.open("", "Print Certificates", "width=800,height=600");
    printWindow.document.write("<html><head><title>Print Certificates</title></head><body>");
    printWindow.document.write(printArea.innerHTML);
    printWindow.document.write("</body></html>");
    printWindow.document.close();
    printWindow.focus();
    printWindow.print();
    printWindow.close();
}
  
// =============================================
// ⚙️ SETTINGS MANAGEMENT
// =============================================
// Handles event settings and configuration

/**
 * Apply and save event settings
 * Updates application state with new settings
 */
function applyEventSettings() {
    applicationState.eventSettings.eventName = document.getElementById('eventName').value.trim() || 'My Event';
    applicationState.eventSettings.eventDate = document.getElementById('eventDate').value || new Date().toISOString().slice(0, 10);
    applicationState.eventSettings.minTeamSize = Math.max(1, parseInt(document.getElementById('minTeamSize').value) || 2);
    applicationState.eventSettings.maxTeamSize = Math.max(applicationState.eventSettings.minTeamSize, parseInt(document.getElementById('maxTeamSize').value) || 5);
    
    persistAllDataToStorage();
    refreshAllDisplays();
    alert('✅ Settings saved successfully!');
}

/**
 * Populate settings form with current values
 */
function populateSettingsForm() {
    document.getElementById('eventName').value = applicationState.eventSettings.eventName;
    document.getElementById('eventDate').value = applicationState.eventSettings.eventDate;
    document.getElementById('minTeamSize').value = applicationState.eventSettings.minTeamSize;
    document.getElementById('maxTeamSize').value = applicationState.eventSettings.maxTeamSize;
}
  

// =============================================
// 📊 DATA IMPORT/EXPORT SYSTEM
// =============================================
// Handles data backup, export, and import functionality

/**
 * Export participant data to CSV format
 * Downloads a CSV file with all participant information
 */
function exportParticipantsToCSV() {
    const csvHeaders = ['Type', 'Name/Team', 'Email', 'Phone', 'Members', 'Present', 'Registered At'];
    
    const csvRows = applicationState.registeredParticipants.map(participant => [
        participant.type,
        participant.type === 'solo' ? participant.name : participant.teamName,
        participant.email || '',
        participant.phone || '',
        participant.type === 'solo' ? '' : participant.members.map(member => `${member.name} (${member.email})`).join('; '),
        participant.present ? 'Yes' : 'No',
        new Date(participant.registeredAt).toLocaleDateString()
    ]);

    const csvContent = [csvHeaders, ...csvRows]
        .map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(','))
        .join('\n');

    downloadFile(csvContent, `${applicationState.eventSettings.eventName}_participants.csv`, 'text/csv');
}

/**
 * Export all application data to JSON format
 * Creates a complete backup of the application state
 */
function exportAllDataToJSON() {
    const exportData = {
        settings: applicationState.eventSettings,
        participants: applicationState.registeredParticipants,
        exportDate: new Date().toISOString(),
        version: '1.0'
    };

    downloadFile(JSON.stringify(exportData, null, 2), `${applicationState.eventSettings.eventName}_backup.json`, 'application/json');
}

/**
 * Import data from JSON file
 * @param {Event} fileEvent - File input change event
 */
function importDataFromJSON(fileEvent) {
    const selectedFile = fileEvent.target.files[0];
    if (!selectedFile) return;

    const fileReader = new FileReader();
    fileReader.onload = function(fileLoadEvent) {
        try {
            const importedData = JSON.parse(fileLoadEvent.target.result);
            
            if (importedData.settings && Array.isArray(importedData.participants)) {
                applicationState.eventSettings = importedData.settings;
                applicationState.registeredParticipants = importedData.participants;
                persistAllDataToStorage();
                populateSettingsForm();
                refreshAllDisplays();
                alert('✅ Data imported successfully!');
            } else {
                alert('❌ Invalid data format. Please check your file.');
            }
        } catch (error) {
            alert('❌ Error reading file. Please make sure it\'s a valid JSON file.');
        }
    };
    fileReader.readAsText(selectedFile);
    fileEvent.target.value = ''; // Reset file input
}

/**
 * Download a file with the given content
 * @param {string} content - File content
 * @param {string} filename - Name of the file to download
 * @param {string} mimeType - MIME type of the file
 */
function downloadFile(content, filename, mimeType) {
    const fileBlob = new Blob([content], { type: mimeType });
    const downloadUrl = URL.createObjectURL(fileBlob);
    const downloadLink = document.createElement('a');
    downloadLink.href = downloadUrl;
    downloadLink.download = filename;
    document.body.appendChild(downloadLink);
    downloadLink.click();
    document.body.removeChild(downloadLink);
    URL.revokeObjectURL(downloadUrl);
}

/**
 * Clear all application data
 * Resets the application to its initial state
 */
function clearAllApplicationData() {
    if (!confirm('⚠️ This will delete ALL data including participants and settings. This action cannot be undone. Are you sure?')) {
        return;
    }
    
    applicationState.registeredParticipants = [];
    applicationState.eventSettings = {
        eventName: 'Tech Conference 2025',
        eventDate: '',
        minTeamSize: 2,
        maxTeamSize: 5
    };
    applicationState.currentlyEditingParticipantId = null;
    persistAllDataToStorage();
    populateSettingsForm();
    refreshAllDisplays();
    alert('✅ All data has been cleared.');
}

// =============================================
// 👑 ADMIN DASHBOARD
// =============================================
// Handles admin-specific functionality and statistics

/**
 * Update admin dashboard statistics
 * Displays current counts and metrics
 */
function updateAdminDashboardStats() {
    const totalParticipants = applicationState.registeredParticipants.length;
    const presentCount = applicationState.registeredParticipants.filter(participant => participant.present).length;
    const teamCount = applicationState.registeredParticipants.filter(participant => participant.type === 'team').length;
    const userCount = applicationState.userAccounts.length;

    document.getElementById('statTotal').textContent = totalParticipants;
    document.getElementById('statPresent').textContent = presentCount;
    document.getElementById('statTeams').textContent = teamCount;
    document.getElementById('statUsers').textContent = userCount;
}

// =============================================
// 🎨 THEME MANAGEMENT
// =============================================
// Handles light/dark theme switching

/**
 * Apply the current theme to the application
 * Updates UI elements based on theme state
 */
function applyCurrentTheme() {
    document.body.classList.toggle('dark', applicationState.currentTheme === 'dark');
    document.getElementById('themeBtn').textContent = applicationState.currentTheme === 'dark' ? '☀️ Light Mode' : '🌙 Dark Mode';
}

/**
 * Toggle between light and dark themes
 * Updates theme state and applies changes
 */
function toggleApplicationTheme() {
    applicationState.currentTheme = applicationState.currentTheme === 'dark' ? 'light' : 'dark';
    persistAllDataToStorage();
    applyCurrentTheme();
}

// =============================================
// 🔄 API DATA MAPPING
// =============================================
// Helper functions to convert between API and local data formats

/**
 * Convert API participant data to local format
 * @param {Object} apiParticipant - Participant data from API
 * @returns {Object} Local participant format
 */
function mapFromApiFormat(apiParticipant) {
    return {
        id: apiParticipant._id || apiParticipant.id,
        type: apiParticipant.type,
        name: apiParticipant.name || '',
        email: apiParticipant.email || '',
        phone: apiParticipant.phone || '',
        teamName: apiParticipant.teamName || '',
        members: Array.isArray(apiParticipant.members) ? apiParticipant.members : [],
        present: !!apiParticipant.present,
        registeredAt: apiParticipant.registeredAt || new Date().toISOString()
    };
}

/**
 * Convert local participant data to API format
 * @param {Object} localParticipant - Local participant data
 * @returns {Object} API participant format
 */
function mapToApiFormat(localParticipant) {
    return {
        type: localParticipant.type,
        name: localParticipant.name || '',
        email: localParticipant.email || '',
        phone: localParticipant.phone || '',
        teamName: localParticipant.teamName || '',
        members: localParticipant.members || [],
        present: !!localParticipant.present,
        registeredAt: localParticipant.registeredAt || new Date().toISOString()
    };
}

// =============================================
// 🧭 NAVIGATION SYSTEM
// =============================================
// Handles tab switching and navigation between different sections

/**
 * Switch to a specific tab
 * @param {string} targetTabId - ID of the tab to switch to
 */
function switchToTab(targetTabId) {
    // Check admin access
    if (targetTabId === 'admin' && (!applicationState.currentUserSession || applicationState.currentUserSession.role !== 'admin')) {
        alert('🔒 Access denied. Administrator privileges required.');
        return;
    }

    // Update active tab buttons
    document.querySelectorAll('nav button').forEach(button => {
        button.classList.toggle('active', button.dataset.tab === targetTabId);
    });

    // Show/hide tab content
    document.querySelectorAll('section.card[data-tab]').forEach(section => {
        section.classList.toggle('hidden', section.dataset.tab !== targetTabId);
    });

    // Special tab handling
    if (targetTabId === 'admin') {
        updateAdminDashboardStats();
    }
}

// =============================================
// 🎨 RENDERING SYSTEM
// =============================================
// Handles all UI updates and display refreshes

/**
 * Refresh all application displays
 * Updates all UI components with current data
 */
function refreshAllDisplays() {
    // Update header information
    document.getElementById('headerTitle').textContent = applicationState.eventSettings.eventName;
    
    // Hide date if empty, otherwise show it
    const headerDateElement = document.getElementById('headerDate');
    if (applicationState.eventSettings.eventDate && applicationState.eventSettings.eventDate.trim() !== '') {
        headerDateElement.textContent = applicationState.eventSettings.eventDate;
        headerDateElement.style.display = 'inline-block';
    } else {
        headerDateElement.style.display = 'none';
    }
    
    // Update team size displays
    document.getElementById('tsRange').textContent = `${applicationState.eventSettings.minTeamSize}-${applicationState.eventSettings.maxTeamSize}`;
    document.getElementById('tmRange').textContent = `${applicationState.eventSettings.minTeamSize}-${applicationState.eventSettings.maxTeamSize}`;
    
    // Render all components
    renderAttendanceTable();
    renderCertificateSelectionList();
    renderEventsGrid();
    refreshAllEventSections();
    
    // Update admin stats if on admin tab
    if (!document.querySelector('section.card[data-tab="admin"]').classList.contains('hidden')) {
        updateAdminDashboardStats();
    }
}

// =============================================
// 🚀 APPLICATION INITIALIZATION
// =============================================
// Sets up all event listeners and initializes the application

document.addEventListener('DOMContentLoaded', function() {
    console.log('🚀 Smart Event Management System Initialized');
    
    // Initialize authentication UI
    updateAuthenticationUI();
    applyCurrentTheme();
    
    // Navigation setup
    document.querySelectorAll('nav button').forEach(button => {
        button.addEventListener('click', () => switchToTab(button.dataset.tab));
    });
    
    // Authentication events
    document.getElementById('logoutBtn').addEventListener('click', logOutUser);
    document.getElementById('goSignup').addEventListener('click', () => switchToTab('signup'));
    document.getElementById('goLogin').addEventListener('click', () => switchToTab('login'));
    
    // Form submissions
    document.getElementById('loginForm').addEventListener('submit', function(e) {
        e.preventDefault();
        authenticateUser();
    });
    
    document.getElementById('signupForm').addEventListener('submit', function(e) {
        e.preventDefault();
        registerNewUser();
    });
    
    document.getElementById('regForm').addEventListener('submit', submitParticipantRegistration);
    
    // Registration type toggle
    document.querySelectorAll('input[name="regType"]').forEach(radio => {
        radio.addEventListener('change', toggleRegistrationType);
    });
    
    // Team management
    document.getElementById('setTeamMembers').addEventListener('click', function() {
        const teamSize = parseInt(prompt(`Enter number of team members (${applicationState.eventSettings.minTeamSize}-${applicationState.eventSettings.maxTeamSize}):`, applicationState.eventSettings.minTeamSize));
        if (teamSize && teamSize >= applicationState.eventSettings.minTeamSize && teamSize <= applicationState.eventSettings.maxTeamSize) {
            createTeamMemberInputRows(teamSize);
        } else {
            alert(`Please enter a number between ${applicationState.eventSettings.minTeamSize} and ${applicationState.eventSettings.maxTeamSize}`);
        }
    });
    
    // Attendance management
    document.getElementById('attSearch').addEventListener('input', renderAttendanceTable);
    document.getElementById('attBody').addEventListener('click', handleAttendanceTableAction);
    document.getElementById('exportCsv').addEventListener('click', exportParticipantsToCSV);
    document.getElementById('printAtt').addEventListener('click', () => window.print());
    
    // Certificate system
    document.getElementById('printCerts').addEventListener('click', printSelectedCertificates);
    
    // QR Code system
    document.getElementById('qrClose').addEventListener('click', closeQRCodeModal);
    document.getElementById('scanQrText').addEventListener('click', processScannedQRCode);
    
    // Settings management
    document.getElementById('saveSettings').addEventListener('click', applyEventSettings);
    document.getElementById('exportJson').addEventListener('click', exportAllDataToJSON);
    document.getElementById('importJson').addEventListener('change', importDataFromJSON);
    document.getElementById('clearAll').addEventListener('click', clearAllApplicationData);
    
    // Theme toggle
    document.getElementById('themeBtn').addEventListener('click', toggleApplicationTheme);
    // Profile side panel setup
    const profileBackdrop = document.getElementById('pfpBackdrop');
    const profileClose = document.getElementById('pfpClose');
    const profileFile = document.getElementById('pfpFile');
    const profilePreview = document.getElementById('pfpPreview');
    const profileInitials = document.getElementById('pfpInitials');
    const profileSave = document.getElementById('pfpSave');
    const profileRemove = document.getElementById('pfpRemove');
    const openProfileBtn = document.getElementById('openPfp');

    /**
     * Generate initials from a name
     * @param {string} fullName - Full name to extract initials from
     * @returns {string} Initials (max 2 characters)
     */
    function generateUserInitials(fullName) {
        const nameParts = (fullName || '').trim().split(/\s+/).filter(Boolean);
        return nameParts.slice(0, 2).map(part => part[0]?.toUpperCase()).join('') || '?';
    }

    /**
     * Load and display user avatar
     * Updates all avatar displays throughout the application
     */
    function loadUserAvatar() {
        const userAvatar = dataStorage.loadData('ems.avatar', null);
        if (userAvatar) {
            profilePreview.src = userAvatar;
            profilePreview.style.display = 'block';
            profileInitials.style.display = 'none';
        } else {
            profilePreview.style.display = 'none';
            profileInitials.style.display = 'flex';
            profileInitials.textContent = generateUserInitials(applicationState.currentUserSession?.name);
        }
        
        // Sync footer info
        document.getElementById('pfpName').textContent = applicationState.currentUserSession?.name || '—';
        document.getElementById('pfpEmail').textContent = applicationState.currentUserSession?.email || '—';
        
        // Sync header chip and admin card
        const chipAvatar = document.getElementById('userChipAvatar');
        const adminAvatar = document.getElementById('adminAvatar');
        if (userAvatar) {
            if (chipAvatar) { chipAvatar.src = userAvatar; chipAvatar.style.display = 'block'; }
            if (adminAvatar) { adminAvatar.src = userAvatar; adminAvatar.style.display = 'block'; }
        } else {
            if (chipAvatar) chipAvatar.style.display = 'none';
            if (adminAvatar) adminAvatar.style.display = 'none';
        }
        
        const adminName = document.getElementById('adminName');
        const adminEmail = document.getElementById('adminEmail');
        if (adminName) adminName.textContent = applicationState.currentUserSession?.name || '—';
        if (adminEmail) adminEmail.textContent = applicationState.currentUserSession?.email || '—';
    }

    /**
     * Open the profile panel
     */
    function openProfilePanel() {
        if (!applicationState.currentUserSession) return;
        loadUserAvatar();
        profileBackdrop.classList.remove('hidden');
        profileBackdrop.classList.add('show');
    }

    /**
     * Close the profile panel
     */
    function closeProfilePanel() {
        profileBackdrop.classList.remove('show');
        profileBackdrop.classList.add('hidden');
    }

    // Profile panel event listeners
    openProfileBtn.addEventListener('click', openProfilePanel);
    profileClose.addEventListener('click', closeProfilePanel);
    profileBackdrop.addEventListener('click', (e) => { 
        if (e.target === profileBackdrop) closeProfilePanel(); 
    });

    // Profile picture file handling
    profileFile.addEventListener('change', () => {
        const selectedFile = profileFile.files[0];
        if (!selectedFile) return;
        const fileReader = new FileReader();
        fileReader.onload = (e) => {
            profilePreview.src = e.target.result;
            profilePreview.style.display = 'block';
            profileInitials.style.display = 'none';
        };
        fileReader.readAsDataURL(selectedFile);
    });

    // Save profile picture
    profileSave.addEventListener('click', () => {
        if (profilePreview.src) {
            dataStorage.saveData('ems.avatar', profilePreview.src);
            alert('✅ Profile picture saved.');
            loadUserAvatar();
            closeProfilePanel();
        }
    });

    // Remove profile picture
    profileRemove.addEventListener('click', () => {
        dataStorage.saveData('ems.avatar', null);
        loadUserAvatar();
    });
    
    // Admin panel
    document.getElementById('adminGoAttendance').addEventListener('click', () => switchToTab('attendance'));
    document.getElementById('adminGoSettings').addEventListener('click', () => switchToTab('settings'));
    document.getElementById('adminExport').addEventListener('click', exportAllDataToJSON);
    
    // Landing page CTAs
    document.getElementById('ctaRegister').addEventListener('click', () => switchToTab('register'));
    document.getElementById('ctaAttendance').addEventListener('click', () => switchToTab('attendance'));
    
    // Quick Actions radial menu
    const quickActions = document.getElementById('quickActions');
    const quickActionsToggle = document.getElementById('qaToggle');
    const quickActionsRegister = document.getElementById('qaRegister');
    const quickActionsAttendance = document.getElementById('qaAttendance');
    const quickActionsTheme = document.getElementById('qaTheme');
    const quickActionsAdmin = document.getElementById('qaAdmin');

    if (quickActions && quickActionsToggle) {
        quickActionsToggle.addEventListener('click', () => {
            quickActions.classList.toggle('open');
        });

        quickActionsRegister && quickActionsRegister.addEventListener('click', () => { switchToTab('register'); quickActions.classList.remove('open'); });
        quickActionsAttendance && quickActionsAttendance.addEventListener('click', () => { switchToTab('attendance'); quickActions.classList.remove('open'); });
        quickActionsTheme && quickActionsTheme.addEventListener('click', () => { toggleApplicationTheme(); quickActions.classList.remove('open'); });
        quickActionsAdmin && quickActionsAdmin.addEventListener('click', () => { switchToTab('admin'); quickActions.classList.remove('open'); });

        // Close when clicking outside
        document.addEventListener('click', (e) => {
            if (!quickActions.contains(e.target)) quickActions.classList.remove('open');
        });
    }

    // Event section click handlers
    document.querySelectorAll('.event-section.clickable').forEach(section => {
        section.addEventListener('click', handleEventSectionClick);
    });
    
    // Initialize forms and render
    populateSettingsForm();
    toggleRegistrationType();
    createTeamMemberInputRows(applicationState.eventSettings.minTeamSize);
    refreshAllDisplays();
    setupEventUIInteractions();
    refreshEventsFromServer();
    
    console.log('✅ System ready! Participants:', applicationState.registeredParticipants.length, 'Users:', applicationState.userAccounts.length);
    console.log('📊 Initial participant data:', applicationState.registeredParticipants);

    // ==== Background particles (lightweight) ====
    initializeBackgroundParticles();
    // Probe backend availability to silence 404s if down
    serverAPI.checkServerHealth().then(isServerUp => {
        console.log('🌐 Server health check completed. Server up:', isServerUp);
        if (!isServerUp) {
            console.log('🌐 Server offline, using local storage');
        } else {
            console.log('🌐 Server online, will sync data');
            // Force refresh data from server since we now know it's available
            refreshAllDisplays();
        }
    });
});

// =============================================
// 🔧 PUBLIC API (for browser console debugging)
// =============================================
// Exposes application state and utilities for debugging

window.EMS = {
    applicationState,
    exportData: exportAllDataToJSON,
    clearData: clearAllApplicationData,
    getStats: () => ({
        participants: applicationState.registeredParticipants.length,
        present: applicationState.registeredParticipants.filter(p => p.present).length,
        teams: applicationState.registeredParticipants.filter(p => p.type === 'team').length,
        users: applicationState.userAccounts.length
    })
};

// =============================================
// ✨ PARTICLE BACKGROUND SYSTEM
// =============================================
// Creates an animated particle background for visual appeal

/**
 * Initialize the animated particle background
 * Creates floating particles with connecting lines
 */
function initializeBackgroundParticles() {
    const canvas = document.getElementById('bgParticles');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const DPR = Math.min(window.devicePixelRatio || 1, 2);
    let width = 0, height = 0;
    let ptr = { x: -9999, y: -9999 };
    let particles = [];

    function resize() {
        width = canvas.clientWidth = window.innerWidth;
        height = canvas.clientHeight = window.innerHeight;
        canvas.width = Math.floor(width * DPR);
        canvas.height = Math.floor(height * DPR);
        ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
        const targetCount = Math.floor((width * height) / 18000); // density-based
        if (particles.length < targetCount) {
            for (let i = particles.length; i < targetCount; i++) particles.push(makeParticle());
        } else if (particles.length > targetCount) {
            particles.length = targetCount;
        }
    }

    function themeColors() {
        const dark = document.body.classList.contains('dark');
        return dark
            ? { dot: 'rgba(148,163,184,0.6)', link: 'rgba(37,99,235,0.25)' }
            : { dot: 'rgba(2,6,23,0.25)', link: 'rgba(37,99,235,0.18)' };
    }

    function makeParticle() {
        return {
            x: Math.random() * width,
            y: Math.random() * height,
            vx: (Math.random() - 0.5) * 0.3,
            vy: (Math.random() - 0.5) * 0.3,
            r: 1 + Math.random() * 1.5
        };
    }

    function step() {
        const colors = themeColors();
        ctx.clearRect(0, 0, width, height);

        // move and draw
        for (const p of particles) {
            p.x += p.vx; p.y += p.vy;
            if (p.x < -10) p.x = width + 10; if (p.x > width + 10) p.x = -10;
            if (p.y < -10) p.y = height + 10; if (p.y > height + 10) p.y = -10;
        }

        // links
        for (let i = 0; i < particles.length; i++) {
            const a = particles[i];
            for (let j = i + 1; j < particles.length; j++) {
                const b = particles[j];
                const dx = a.x - b.x, dy = a.y - b.y;
                const d2 = dx*dx + dy*dy;
                if (d2 < 110*110) {
                    const alpha = 1 - Math.sqrt(d2) / 110;
                    ctx.strokeStyle = colors.link;
                    ctx.globalAlpha = alpha;
                    ctx.beginPath();
                    ctx.moveTo(a.x, a.y);
                    ctx.lineTo(b.x, b.y);
                    ctx.stroke();
                }
            }
        }
        ctx.globalAlpha = 1;

        // draw dots
        ctx.fillStyle = colors.dot;
        for (const p of particles) {
            const dx = p.x - ptr.x, dy = p.y - ptr.y;
            const d2 = dx*dx + dy*dy;
            const boost = d2 < 160*160 ? 1.2 : 1;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.r * boost, 0, Math.PI * 2);
            ctx.fill();
        }

        requestAnimationFrame(step);
    }

    window.addEventListener('resize', resize);
    window.addEventListener('mousemove', (e) => { ptr.x = e.clientX; ptr.y = e.clientY; });
    window.addEventListener('mouseout', () => { ptr.x = -9999; ptr.y = -9999; });

    // react to theme changes
    const observer = new MutationObserver(() => {});
    observer.observe(document.body, { attributes: true, attributeFilter: ['class'] });

    resize();
    step();
}

// (Parallax tilt removed by request)