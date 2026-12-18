import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  Compass,
  Headphones,
  MapPin,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  X,
  Zap,
} from 'lucide-react';
import homeHeroGreen from '../assets/home-hero-green.png';
import casablancaCardsBg from '../assets/casablanca-cards-bg.jpg';
import vehicleCarImg from '../assets/vehicle-car.png';
import vehicleMotoImg from '../assets/vehicle-moto.png';
import { ParkingCard } from '../components/parking/ParkingCard.jsx';
import { LoadingScreen } from '../components/common/Spinner.jsx';
import { EmptyState } from '../components/common/EmptyState.jsx';
import { parkingService } from '../services/parkingService.js';
import { apiError } from '../services/api.js';
import { useToast } from '../context/ToastContext.jsx';
import { useSocket } from '../context/SocketContext.jsx';
import { useGeolocation } from '../hooks/useGeolocation.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { cn } from '../utils/cn.js';

const FILTER_OPTIONS = [
  { id: 'all', label: 'All Parkings' },
  { id: 'available', label: 'Available Only' },
  { id: 'unavailable', label: 'Not Available Only' },
];

const VEHICLE_OPTIONS = [
  { id: 'all', label: 'All Types', images: [] },
  { id: 'cars', label: 'Type Voiture', images: [vehicleCarImg] },
  { id: 'motorcycles', label: 'Type Moto', images: [vehicleMotoImg] },
  { id: 'both', label: 'Voiture & Moto', images: [vehicleCarImg, vehicleMotoImg] },
];

const HERO_PILLS = [
  { icon: Zap, label: 'Fast Booking' },
  { icon: ShieldCheck, label: 'Secure & Safe' },
  { icon: MapPin, label: 'Real-Time' },
  { icon: Headphones, label: '24/7 Support' },
];

export function Parkings() {
  useDocumentTitle('Home — Smart Parking Casablanca');
  const toast = useToast();
  const { socket } = useSocket();
  const { coords } = useGeolocation({ autoFetch: true });

  const [parkings, setParkings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [availabilityFilter, setAvailabilityFilter] = useState('all'); // 'all' | 'available' | 'unavailable'
  const [vehicleFilter, setVehicleFilter] = useState('all'); // 'all' | 'cars' | 'motorcycles' | 'both'
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [typeDropdownOpen, setTypeDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);
  const typeDropdownRef = useRef(null);

  useEffect(() => {
    const onOutsideClick = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setDropdownOpen(false);
      }
      if (typeDropdownRef.current && !typeDropdownRef.current.contains(event.target)) {
        setTypeDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutsideClick);
    return () => document.removeEventListener('mousedown', onOutsideClick);
  }, []);

  const fetchParkings = useCallback(async () => {
    try {
      const data = await parkingService.list({
        search: search.trim() || undefined,
        lat: coords.lat,
        lng: coords.lng,
        sort: 'nearest',
      });
      setParkings(data);
    } catch (error) {
      toast.error(apiError(error, 'Failed to load Casablanca parkings.'));
    } finally {
      setLoading(false);
    }
  }, [search, coords.lat, coords.lng, toast]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchParkings();
    }, 180);
    return () => clearTimeout(timer);
  }, [fetchParkings]);

  useEffect(() => {
    if (!socket) return undefined;
    const handleUpdate = ({ parking: updated }) => {
      if (!updated) return;
      setParkings((prev) =>
        prev.map((p) =>
          p.id === updated.id
            ? {
                ...updated,
                distanceKm: p.distanceKm ?? updated.distanceKm,
              }
            : p,
        ),
      );
    };
    socket.on('parking:updated', handleUpdate);
    return () => socket.off('parking:updated', handleUpdate);
  }, [socket]);

  const displayedParkings = useMemo(() => {
    return parkings.filter((p) => {
      if (availabilityFilter === 'available' && p.isFull) return false;
      if (availabilityFilter === 'unavailable' && !p.isFull) return false;

      if (vehicleFilter !== 'all') {
        const types = new Set((p.floors || []).map((f) => f.vehicleType || 'both'));
        if (vehicleFilter === 'cars' && !types.has('cars') && !types.has('both')) return false;
        if (vehicleFilter === 'motorcycles' && !types.has('motorcycles') && !types.has('both')) return false;
        if (
          vehicleFilter === 'both' &&
          !types.has('both') &&
          !(types.has('cars') && types.has('motorcycles'))
        ) {
          return false;
        }
      }
      return true;
    });
  }, [parkings, availabilityFilter, vehicleFilter]);

  const activeFilterOption =
    FILTER_OPTIONS.find((opt) => opt.id === availabilityFilter) || FILTER_OPTIONS[0];
  const activeVehicleOption =
    VEHICLE_OPTIONS.find((opt) => opt.id === vehicleFilter) || VEHICLE_OPTIONS[0];

  return (
    <div>
      {/* Full-Bleed Edge-to-Edge Hero Banner (Natural Bright Garage + White Car + Green P Sign) */}
      <section className="relative left-1/2 -mt-6 w-screen -translate-x-1/2 overflow-hidden border-b border-primary/20 bg-[#0B0E11]">
        <div className="pointer-events-none absolute inset-y-0 right-0 w-full lg:w-[66%]">
          <img
            src={homeHeroGreen}
            alt="Smart Parking Casablanca Garage"
            className="h-full w-full object-cover object-right opacity-95 lg:opacity-100"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#0B0E11] via-[#0B0E11]/75 via-30% to-transparent" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0B0E11]/70 via-transparent to-[#0B0E11]/25 lg:hidden" />
        </div>

        <div className="relative z-10 mx-auto max-w-[1440px] px-4 py-8 sm:px-7 sm:py-10 lg:px-9">
          <div className="lg:max-w-[54%]">
            <h1 className="text-3xl font-extrabold leading-[1.06] tracking-tight text-white sm:text-4xl lg:text-[3rem]">
              Find &amp; Reserve
              <br />
              <span className="relative inline-block text-primary">
                a Parking
                <span className="absolute -bottom-1 left-0 right-0 h-0.5 rounded-full bg-gradient-to-r from-primary via-primary/70 to-transparent" />
              </span>{' '}
              Floor
            </h1>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-white/80 sm:text-[15px]">
              Instant spot booking by floor — no approval, no fixed entry or exit times.
            </p>

            <div className="mt-6 flex flex-wrap gap-2.5">
              {HERO_PILLS.map((pill) => {
                const Icon = pill.icon;
                return (
                  <span
                    key={pill.label}
                    className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-[#0C1A11]/85 px-3.5 py-2 text-xs font-bold text-white/95 backdrop-blur-md"
                  >
                    <Icon size={14} className="text-primary" />
                    {pill.label}
                  </span>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Full-Section AI-Generated Casablanca & Hassan II Mosque Backdrop Behind Search & Cards */}
      <section className="relative left-1/2 -mb-12 w-screen -translate-x-1/2 overflow-hidden pb-28 pt-7">
        <img
          src={casablancaCardsBg}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-bottom"
        />

        <div className="relative z-10 mx-auto max-w-[1440px] space-y-6 px-4 sm:px-7 lg:px-9">
          {/* Search + All Parkings Dropdown + Vehicle Type Dropdown */}
          <div className="relative z-20 flex flex-col gap-3 lg:flex-row lg:items-center">
            <div className="relative flex-1">
              <Search
                size={18}
                className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-primary/80"
              />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search parking by name, street, or neighborhood in Casablanca..."
                className="w-full rounded-2xl border border-white/[0.12] bg-[#0B1610]/85 py-3.5 pl-12 pr-10 text-sm text-white placeholder:text-white/40 shadow-card backdrop-blur-md focus:border-primary/60"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-muted hover:text-white"
                  aria-label="Clear search"
                >
                  <X size={15} />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5 sm:flex-nowrap">
              {/* All Parkings Dropdown */}
              <div className="relative flex-1 sm:flex-initial" ref={dropdownRef}>
                <button
                  type="button"
                  onClick={() => {
                    setDropdownOpen((open) => !open);
                    setTypeDropdownOpen(false);
                  }}
                  className={cn(
                    'inline-flex w-full items-center justify-between gap-2.5 rounded-2xl px-5 py-3.5 text-xs font-extrabold transition sm:w-auto',
                    availabilityFilter === 'unavailable'
                      ? 'bg-blue-500 text-white shadow-[0_8px_28px_-8px_rgba(59,130,246,0.85)] hover:bg-blue-400'
                      : 'bg-primary text-[#07140A] shadow-[0_8px_28px_-8px_rgba(117,247,121,0.85)] hover:bg-primary-soft',
                  )}
                  aria-expanded={dropdownOpen}
                  aria-haspopup="listbox"
                >
                  <span className="inline-flex items-center gap-2">
                    <SlidersHorizontal size={15} />
                    {activeFilterOption.label}
                  </span>
                  <ChevronDown
                    size={15}
                    className={cn('transition-transform', dropdownOpen && 'rotate-180')}
                  />
                </button>

                {dropdownOpen && (
                  <div
                    role="listbox"
                    className="absolute right-0 top-[calc(100%+10px)] z-30 w-56 rounded-2xl border border-white/10 bg-[#0E1812]/95 p-1.5 shadow-2xl backdrop-blur-xl"
                  >
                    <button
                      type="button"
                      role="option"
                      aria-selected={availabilityFilter === 'all'}
                      onClick={() => {
                        setAvailabilityFilter('all');
                        setDropdownOpen(false);
                      }}
                      className={cn(
                        'flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-left text-xs font-bold transition',
                        availabilityFilter === 'all'
                          ? 'bg-white/10 text-white'
                          : 'text-muted hover:bg-white/[0.04] hover:text-white',
                      )}
                    >
                      <span className="h-2.5 w-2.5 rounded-full bg-white/70" />
                      All Parkings
                    </button>

                    <button
                      type="button"
                      role="option"
                      aria-selected={availabilityFilter === 'available'}
                      onClick={() => {
                        setAvailabilityFilter('available');
                        setDropdownOpen(false);
                      }}
                      className={cn(
                        'mt-1 flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-left text-xs font-bold transition',
                        availabilityFilter === 'available'
                          ? 'border border-primary/30 bg-primary/15 text-primary'
                          : 'text-primary/85 hover:bg-primary/10',
                      )}
                    >
                      <span className="h-2.5 w-2.5 rounded-full bg-primary shadow-[0_0_8px_#75F779]" />
                      Available Only
                    </button>

                    <button
                      type="button"
                      role="option"
                      aria-selected={availabilityFilter === 'unavailable'}
                      onClick={() => {
                        setAvailabilityFilter('unavailable');
                        setDropdownOpen(false);
                      }}
                      className={cn(
                        'mt-1 flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-left text-xs font-bold transition',
                        availabilityFilter === 'unavailable'
                          ? 'border border-blue-400/40 bg-blue-500/20 text-blue-400'
                          : 'text-blue-400 hover:bg-blue-500/10',
                      )}
                    >
                      <span className="h-2.5 w-2.5 rounded-full bg-blue-400 shadow-[0_0_8px_#60A5FA]" />
                      Not Available Only
                    </button>
                  </div>
                )}
              </div>

              {/* Vehicle Type Dropdown (Type Voiture / Type Moto / Voiture & Moto) */}
              <div className="relative flex-1 sm:flex-initial" ref={typeDropdownRef}>
                <button
                  type="button"
                  onClick={() => {
                    setTypeDropdownOpen((open) => !open);
                    setDropdownOpen(false);
                  }}
                  className={cn(
                    'inline-flex w-full items-center justify-between gap-2.5 rounded-2xl border px-4 py-3 text-xs font-extrabold backdrop-blur-md transition sm:w-auto',
                    vehicleFilter !== 'all'
                      ? 'border-primary/50 bg-[#0D2114]/95 text-primary shadow-[0_8px_24px_-10px_rgba(117,247,121,0.7)]'
                      : 'border-white/[0.14] bg-[#0B1610]/90 text-white hover:border-primary/40',
                  )}
                  aria-expanded={typeDropdownOpen}
                  aria-haspopup="listbox"
                >
                  <span className="inline-flex items-center gap-2">
                    {activeVehicleOption.images.length > 0 ? (
                      <span className="inline-flex items-center gap-1">
                        {activeVehicleOption.images.map((src, i) => (
                          <img key={i} src={src} alt="" className="h-5 w-auto object-contain" />
                        ))}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1">
                        <img src={vehicleCarImg} alt="" className="h-4 w-auto object-contain opacity-90" />
                        <img src={vehicleMotoImg} alt="" className="h-4 w-auto object-contain opacity-90" />
                      </span>
                    )}
                    <span>{vehicleFilter === 'all' ? 'Type' : activeVehicleOption.label}</span>
                  </span>
                  <ChevronDown
                    size={15}
                    className={cn('transition-transform', typeDropdownOpen && 'rotate-180')}
                  />
                </button>

                {typeDropdownOpen && (
                  <div
                    role="listbox"
                    className="absolute right-0 top-[calc(100%+10px)] z-30 w-64 rounded-2xl border border-white/10 bg-[#0E1812]/95 p-1.5 shadow-2xl backdrop-blur-xl"
                  >
                    {VEHICLE_OPTIONS.map((opt) => {
                      const selected = vehicleFilter === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          role="option"
                          aria-selected={selected}
                          onClick={() => {
                            setVehicleFilter(opt.id);
                            setTypeDropdownOpen(false);
                          }}
                          className={cn(
                            'mt-1 first:mt-0 flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-xs font-bold transition',
                            selected
                              ? 'border border-primary/30 bg-primary/15 text-primary'
                              : 'text-white/85 hover:bg-white/[0.06] hover:text-white',
                          )}
                        >
                          <span className="flex w-16 shrink-0 items-center justify-center gap-1.5">
                            {opt.images.length > 0 ? (
                              opt.images.map((src, i) => (
                                <img
                                  key={i}
                                  src={src}
                                  alt=""
                                  className={cn(
                                    'w-auto shrink-0 object-contain',
                                    opt.images.length > 1 ? 'h-4' : 'h-5',
                                  )}
                                />
                              ))
                            ) : (
                              <span className="h-2.5 w-2.5 rounded-full bg-white/70" />
                            )}
                          </span>
                          <span>{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Parking Cards Grid */}
          {loading ? (
            <LoadingScreen label="Loading live Casablanca parkings..." />
          ) : displayedParkings.length ? (
            <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
              {displayedParkings.map((parking, index) => (
                <ParkingCard key={parking.id} parking={parking} index={index} />
              ))}
            </div>
          ) : (
            <EmptyState
              icon={Compass}
              title="No parkings match your filter"
              description="Try clearing the search query or resetting the availability and vehicle filters."
              actionLabel="Show All Parkings"
              onAction={() => {
                setSearch('');
                setAvailabilityFilter('all');
                setVehicleFilter('all');
              }}
            />
          )}

          {/* Bottom-right label over the Hassan II Mosque & neon-green wave backdrop */}
          <div className="flex justify-end pt-4">
            <span className="text-xs italic tracking-wide text-white/75">
              Smart City · <span className="border-b border-primary/60 pb-0.5 text-primary">Smart Parking</span>
            </span>
          </div>
        </div>
      </section>
    </div>
  );
}
