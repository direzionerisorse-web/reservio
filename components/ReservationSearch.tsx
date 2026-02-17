"use client";

import { useState, useEffect, useRef } from "react";
import { Search, X } from "lucide-react";

interface Reservation {
  id: string;
  name: string;
  email?: string;
  phone: string;
  date: string;
  time: string;
  pax: number;
  guests_adults?: number;
  guests_children?: number;
  area?: string;
  status: "confirmed" | "pending" | "completed" | "cancelled";
  notes?: string;
}

interface SavedSearch {
  id: string;
  query: string;
  timestamp: number;
}

function makeSavedSearch(rawQuery: string): SavedSearch {
  const query = rawQuery.trim();
  const now = Date.now();
  return {
    id: String(now),
    query,
    timestamp: now,
  };
}

interface ReservationSearchProps {
  reservations: Reservation[];
  onSearch: (filtered: Reservation[]) => void;
}

export default function ReservationSearch({
  reservations,
  onSearch,
}: ReservationSearchProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [savedSearches, setSavedSearches] = useState<SavedSearch[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [showSaved, setShowSaved] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const suggestionsRef = useRef<HTMLDivElement>(null);

  // Carica ricerche salvate dal localStorage
  useEffect(() => {
    const saved = localStorage.getItem("reservationSearches");
    if (saved) {
      setSavedSearches(JSON.parse(saved));
    }
  }, []);

  // Filtra prenotazioni in base alla ricerca
  useEffect(() => {
    if (searchQuery.trim() === "") {
      onSearch(reservations);
      setSuggestions([]);
      setShowSuggestions(false);
      return;
    }

    const query = searchQuery.toLowerCase();
    const filtered = reservations.filter((res) => {
      const nameMatch = res.name.toLowerCase().includes(query);
      const phoneMatch = res.phone.toLowerCase().includes(query);
      const dateMatch = res.date.includes(query);
      const emailMatch = res.email?.toLowerCase().includes(query);
      return nameMatch || phoneMatch || dateMatch || emailMatch;
    });

    onSearch(filtered);

    // Genera suggerimenti da nomi e telefoni
    const newSuggestions = new Set<string>();
    reservations.forEach((res) => {
      if (res.name.toLowerCase().includes(query)) {
        newSuggestions.add(res.name);
      }
      if (res.phone.toLowerCase().includes(query)) {
        newSuggestions.add(res.phone);
      }
    });

    setSuggestions(Array.from(newSuggestions).slice(0, 8));
    setShowSuggestions(true);
  }, [searchQuery, reservations, onSearch]);

  // Chiudi suggerimenti quando clicchi fuori
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        suggestionsRef.current &&
        !suggestionsRef.current.contains(e.target as Node) &&
        searchInputRef.current &&
        !searchInputRef.current.contains(e.target as Node)
      ) {
        setShowSuggestions(false);
        setShowSaved(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSuggestionClick = (suggestion: string) => {
    setSearchQuery(suggestion);
    setShowSuggestions(false);
    saveSearch(suggestion);
  };

  const handleSavedSearchClick = (query: string) => {
    setSearchQuery(query);
    setShowSaved(false);
  };

  const saveSearch = (query: string) => {
    const trimmed = query.trim();
    if (trimmed === "") return;

    const newSearch = makeSavedSearch(trimmed);

    const updated = [
      newSearch,
      ...savedSearches.filter((s) => s.query !== trimmed),
    ].slice(0, 10);
    setSavedSearches(updated);
    localStorage.setItem("reservationSearches", JSON.stringify(updated));
  };

  const deleteSavedSearch = (id: string) => {
    const updated = savedSearches.filter((s) => s.id !== id);
    setSavedSearches(updated);
    localStorage.setItem("reservationSearches", JSON.stringify(updated));
  };

  const clearSearch = () => {
    setSearchQuery("");
    setSuggestions([]);
    setShowSuggestions(false);
    searchInputRef.current?.focus();
  };

  return (
    <div className="mb-6 relative">
      <div className="relative">
        <div className="relative flex items-center">
          <Search size={20} className="absolute left-3 text-slate-400" />
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onFocus={() => {
              if (searchQuery.trim() === "" && savedSearches.length > 0) {
                setShowSaved(true);
              } else if (searchQuery.trim() !== "") {
                setShowSuggestions(true);
              }
            }}
            placeholder="Cerca per nome, telefono, data, email..."
            className="w-full pl-10 pr-10 py-3 border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-700 text-slate-900 dark:text-white placeholder-slate-500 dark:placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500"
          />
          {searchQuery && (
            <button
              onClick={clearSearch}
              className="absolute right-3 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
            >
              <X size={20} />
            </button>
          )}
        </div>

        {/* Suggerimenti */}
        {showSuggestions && suggestions.length > 0 && (
          <div
            ref={suggestionsRef}
            className="absolute top-full left-0 right-0 mt-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 rounded-lg shadow-lg z-10"
          >
            <div className="p-2">
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 px-3 py-2">
                SUGGERIMENTI
              </p>
              {suggestions.map((suggestion, idx) => (
                <button
                  key={idx}
                  onClick={() => handleSuggestionClick(suggestion)}
                  className="w-full text-left px-3 py-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded transition-colors text-slate-900 dark:text-white"
                >
                  <span className="text-sm">{suggestion}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Ricerche Salvate */}
        {showSaved && savedSearches.length > 0 && (
          <div
            ref={suggestionsRef}
            className="absolute top-full left-0 right-0 mt-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 rounded-lg shadow-lg z-10"
          >
            <div className="p-2">
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 px-3 py-2">
                RICERCHE RECENTI
              </p>
              {savedSearches.map((search) => (
                <div
                  key={search.id}
                  className="flex items-center justify-between px-3 py-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded transition-colors group"
                >
                  <button
                    onClick={() => handleSavedSearchClick(search.query)}
                    className="flex-1 text-left text-sm text-slate-900 dark:text-white"
                  >
                    {search.query}
                  </button>
                  <button
                    onClick={() => deleteSavedSearch(search.id)}
                    className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-red-600 transition-all"
                  >
                    <X size={16} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Info ricerca */}
      {searchQuery && (
        <div className="mt-2 text-sm text-slate-500 dark:text-slate-400">
          Risultati:{" "}
          <span className="font-semibold text-slate-900 dark:text-white">
            {reservations.length}
          </span>{" "}
          prenotazioni
        </div>
      )}
    </div>
  );
}
