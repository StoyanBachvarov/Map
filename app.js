// State
let user = null;
let locations = [];
let map = null;
let markers = {};
let activeLocationId = null;

// DOM Elements
const loginModal = document.getElementById('login-modal');
const editModal = document.getElementById('edit-modal');
const loginBtn = document.getElementById('login-toggle-btn');
const logoutBtn = document.getElementById('logout-btn');
const closeModals = document.querySelectorAll('.close-modal');
const loginForm = document.getElementById('login-form');
const editForm = document.getElementById('edit-form');
const locationsList = document.getElementById('locations-list');
const userInfo = document.getElementById('user-info');
const authForms = document.getElementById('auth-forms');
const userEmailSpan = document.getElementById('user-email');
const signupBtn = document.getElementById('signup-btn');

// Initialize
window.addEventListener('DOMContentLoaded', async () => {
    initMap();
    await checkUser();
    
    // Auth Event Listeners
    loginBtn.addEventListener('click', () => showModal(loginModal));
    logoutBtn.addEventListener('click', handleLogout);
    loginForm.addEventListener('submit', handleLogin);
    signupBtn.addEventListener('click', handleSignup);
    editForm.addEventListener('submit', handleUpdateLocation);
    
    // Close Modal Listeners
    closeModals.forEach(btn => {
        btn.addEventListener('click', () => {
            loginModal.classList.remove('show');
            editModal.classList.remove('show');
        });
    });

    // Close modal on outside click
    window.addEventListener('click', (e) => {
        if (e.target === loginModal) loginModal.classList.remove('show');
        if (e.target === editModal) editModal.classList.remove('show');
    });
});

// Map Initialization
function initMap() {
    // Default view (Sofia, Bulgaria)
    map = L.map('map').setView([42.6977, 23.3219], 13);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    }).addTo(map);

    // Map Click Event
    map.on('click', onMapClick);
}

// Auth Functions
async function checkUser() {
    const { data: { session } } = await supabaseClient.auth.getSession();
    
    if (session) {
        user = session.user;
        loadLocations();
    } else {
        clearLocations();
    }
    
    updateAuthUI(!!user);

    supabaseClient.auth.onAuthStateChange((_event, session) => {
        const previousUser = user;
        user = session?.user || null;
        
        updateAuthUI(!!user);
        
        // Only fetch data if the user has changed or logged in
        if (user && (!previousUser || previousUser.id !== user.id)) {
            loadLocations();
        } else if (!user) {
            clearLocations();
        }
    });
}

function updateAuthUI(isLoggedIn) {
    if (isLoggedIn) {
        userInfo.style.display = 'flex';
        authForms.style.display = 'none';
        if (user) {
            userEmailSpan.textContent = user.email;
        }
        loginModal.classList.remove('show');
    } else {
        userInfo.style.display = 'none';
        authForms.style.display = 'block';
    }
}

async function handleLogin(e) {
    e.preventDefault();
    const email = document.getElementById('email').value;
    const password = document.getElementById('password').value;
    const messageEl = document.getElementById('auth-message');

    const { error } = await supabaseClient.auth.signInWithPassword({ email, password });
    
    if (error) {
        messageEl.textContent = error.message;
        messageEl.style.color = 'red';
    } else {
        // Success handled by onAuthStateChange, but we can clear the form
        loginForm.reset();
        messageEl.textContent = '';
    }
}

async function handleSignup() {
    const email = document.getElementById('email').value;
    const password = document.getElementById('password').value;
    const messageEl = document.getElementById('auth-message');

    if (!email || !password) {
        messageEl.textContent = 'Please enter email and password';
        messageEl.style.color = 'red';
        return;
    }

    // Get prompt for name if needed, or default
    const { error } = await supabaseClient.auth.signUp({
        email,
        password,
        options: {
            data: { full_name: email.split('@')[0] } 
        }
    });

    if (error) {
        messageEl.textContent = error.message;
        messageEl.style.color = 'red';
    } else {
        messageEl.textContent = 'Check your email for confirmation link!';
        messageEl.style.color = 'green';
    }
}

async function handleLogout() {
    await supabaseClient.auth.signOut();
}

function showModal(modal) {
    modal.classList.add('show');
}

// Data Handling
async function loadLocations() {
    locationsList.innerHTML = '<div class="empty-state"><i class="fa-solid fa-spinner fa-spin"></i> Loading...</div>';

    const { data, error } = await supabaseClient
        .from('locations')
        .select('*')
        .order('created_at', { ascending: false });

    if (error) {
        console.error('Error loading locations:', error);
        locationsList.innerHTML = `<div class="empty-state error"><i class="fa-solid fa-triangle-exclamation"></i> Error loading locations. Try refreshing.</div>`;
        return;
    }

    locations = data;
    renderLocations();
    renderMarkers();
    
    // Fit bounds if we have locations
    if (locations.length > 0) {
        const bounds = locations.map(l => [l.latitude, l.longitude]);
        map.fitBounds(bounds, { padding: [50, 50], maxZoom: 15 });
    }
}

function clearLocations() {
    locations = [];
    renderLocations();
    // Clear markers
    Object.values(markers).forEach(marker => map.removeLayer(marker));
    markers = {};
}

// Location Interactions
function onMapClick(e) {
    if (!user) {
        alert('Please login to add locations');
        return;
    }

    const { lat, lng } = e.latlng;
    
    const popupContent = `
        <div class="popup-form">
            <h4>Add Location</h4>
            <input type="text" id="new-title" placeholder="Location Title" style="width:100%">
            <textarea id="new-desc" placeholder="Description" rows="2" style="width:100%"></textarea>
            <button class="btn btn-primary btn-sm" onclick="saveNewLocation(${lat}, ${lng})">Save Location</button>
        </div>
    `;

    L.popup()
        .setLatLng(e.latlng)
        .setContent(popupContent)
        .openOn(map);
}

window.saveNewLocation = async (lat, lng) => {
    const title = document.getElementById('new-title').value;
    const description = document.getElementById('new-desc').value;

    if (!title) {
        alert('Please enter a title');
        return;
    }

    const { data, error } = await supabaseClient
        .from('locations')
        .insert([{
            user_profile_id: user.id,
            latitude: lat,
            longitude: lng,
            title,
            description
        }])
        .select()
        .single();

    if (error) {
        alert('Error saving location: ' + error.message);
    } else {
        map.closePopup();
        locations.unshift(data);
        renderLocations();
        addMarker(data);
        highlightCard(data.id);
    }
};

function renderMarkers() {
    // Clear existing
    Object.values(markers).forEach(marker => map.removeLayer(marker));
    markers = {};

    locations.forEach(addMarker);
}

function addMarker(location) {
    const marker = L.marker([location.latitude, location.longitude])
        .addTo(map)
        .bindPopup(`
            <div class="popup-info">
                <strong>${location.title}</strong><br>
                ${location.description || ''}
            </div>
        `);

    marker.on('click', () => {
        highlightCard(location.id);
        ScrollToCard(location.id);
    });

    markers[location.id] = marker;
}

function renderLocations() {
    locationsList.innerHTML = '';

    if (!user) {
        locationsList.innerHTML = '<div class="empty-state">Please login to view your locations.</div>';
        return;
    }

    if (locations.length === 0) {
        locationsList.innerHTML = '<div class="empty-state">No locations yet. Click the map to add one!</div>';
        return;
    }

    locations.forEach(loc => {
        const card = document.createElement('div');
        card.className = `location-card ${activeLocationId === loc.id ? 'active' : ''}`;
        card.id = `card-${loc.id}`;
        card.innerHTML = `
            <div class="card-header">
                <span class="card-title">${loc.title}</span>
                <div class="card-actions">
                    <button class="btn btn-secondary btn-icon" onclick="viewLocation('${loc.id}', event)" title="View on Map"><i class="fa-solid fa-eye"></i></button>
                    <button class="btn btn-secondary btn-icon" onclick="editLocation('${loc.id}', event)" title="Edit"><i class="fa-solid fa-pen"></i></button>
                    <button class="btn btn-danger btn-icon" onclick="deleteLocation('${loc.id}', event)" title="Delete"><i class="fa-solid fa-trash"></i></button>
                </div>
            </div>
            <div class="card-coords"><i class="fa-solid fa-location-dot"></i> ${loc.latitude.toFixed(4)}, ${loc.longitude.toFixed(4)}</div>
            <div class="card-desc">${loc.description || ''}</div>
        `;

        card.addEventListener('click', () => {
            viewLocation(loc.id, null);
        });

        locationsList.appendChild(card);
    });
}

function highlightCard(id) {
    // Remove active class from all
    document.querySelectorAll('.location-card').forEach(c => c.classList.remove('active'));
    
    // Add to current
    const card = document.getElementById(`card-${id}`);
    if (card) {
        card.classList.add('active');
        activeLocationId = id;
    }
}

function ScrollToCard(id) {
    const card = document.getElementById(`card-${id}`);
    if (card) {
        card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
}

// Global functions for card buttons
window.viewLocation = (id, event) => {
    if (event) event.stopPropagation();
    
    const loc = locations.find(l => l.id === id);
    if (!loc) return;

    // Center map
    map.flyTo([loc.latitude, loc.longitude], 15);
    
    // Open popup
    if (markers[id]) {
        markers[id].openPopup();
    }
    
    highlightCard(id);
};

window.deleteLocation = async (id, event) => {
    if (event) event.stopPropagation();
    
    if (!confirm('Are you sure you want to delete this location?')) return;

    const { error } = await supabaseClient
        .from('locations')
        .delete()
        .eq('id', id);

    if (error) {
        alert('Error deleting: ' + error.message);
    } else {
        // Remove from local state
        locations = locations.filter(l => l.id !== id);
        
        // Remove marker
        if (markers[id]) {
            map.removeLayer(markers[id]);
            delete markers[id];
        }

        renderLocations();
    }
};

window.editLocation = (id, event) => {
    if (event) event.stopPropagation();

    const loc = locations.find(l => l.id === id);
    if (!loc) return;

    document.getElementById('edit-id').value = loc.id;
    document.getElementById('edit-title').value = loc.title;
    document.getElementById('edit-description').value = loc.description || '';
    
    showModal(editModal);
};

async function handleUpdateLocation(e) {
    e.preventDefault();
    
    const id = document.getElementById('edit-id').value;
    const title = document.getElementById('edit-title').value;
    const description = document.getElementById('edit-description').value;

    const { data, error } = await supabaseClient
        .from('locations')
        .update({ title, description })
        .eq('id', id)
        .select()
        .single();

    if (error) {
        alert('Error updating: ' + error.message);
    } else {
        // Update local state
        const index = locations.findIndex(l => l.id === id);
        if (index !== -1) {
            locations[index] = data;
        }

        renderLocations();
        
        // Update marker popup
        if (markers[id]) {
            markers[id].setPopupContent(`
                <div class="popup-info">
                    <strong>${data.title}</strong><br>
                    ${data.description || ''}
                </div>
            `);
        }
        
        editModal.classList.remove('show');
        highlightCard(id);
    }
}
