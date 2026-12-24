import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import type { StudentProfile } from '../types/contracts';

interface ProfileModalProps {
  open: boolean;
  profile: StudentProfile;
  onClose: () => void;
  onSave: (updated: StudentProfile) => void;
}

export function ProfileModal({ open, profile, onClose, onSave }: ProfileModalProps) {
  const [name, setName] = useState(profile.name);
  const [targetDegree, setTargetDegree] = useState(profile.target_degree);
  const [targetCountries, setTargetCountries] = useState(
    profile.target_countries.join(', ')
  );
  const [targetIntake, setTargetIntake] = useState(profile.target_intake);
  const [targetExams, setTargetExams] = useState(profile.target_exams.join(', '));
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setName(profile.name);
      setTargetDegree(profile.target_degree);
      setTargetCountries(profile.target_countries.join(', '));
      setTargetIntake(profile.target_intake);
      setTargetExams(profile.target_exams.join(', '));
      setError('');
    }
  }, [open, profile]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !targetDegree.trim() || !targetIntake.trim()) {
      setError('Name, Target Degree, and Target Intake are required.');
      return;
    }
    const countries = targetCountries
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const exams = targetExams
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    onSave({
      ...profile,
      name: name.trim(),
      target_degree: targetDegree.trim(),
      target_countries: countries.length > 0 ? countries : ['USA'],
      target_intake: targetIntake.trim(),
      target_exams: exams.length > 0 ? exams : ['GRE'],
    });
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="profile-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[2px] dark:bg-black/60"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            className="w-full max-w-md rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] p-5 dark:border-[#27272A] dark:bg-[#18181B]"
          >
            <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3 dark:border-[#27272A]">
              <div>
                <h2
                  id="profile-modal-title"
                  className="text-[15px] font-semibold text-[#0F172A] dark:text-[#FAFAFA]"
                >
                  Student Profile & Goals
                </h2>
                <p className="text-[12px] text-[#64748B] dark:text-zinc-400">
                  ID: <span className="font-mono">{profile.student_id}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close profile editor"
                className="rounded-lg p-1.5 text-[#64748B] hover:bg-slate-100 hover:text-[#0F172A] dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-[#FAFAFA]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
              {error && (
                <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[12px] text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
                  {error}
                </p>
              )}

              <div>
                <label
                  htmlFor="profile-name"
                  className="mb-1 block text-[12px] font-medium text-[#0F172A] dark:text-zinc-200"
                >
                  Full Name
                </label>
                <input
                  id="profile-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-[13px] text-[#0F172A] focus:border-indigo-500 focus:outline-none dark:border-[#27272A] dark:bg-[#09090B] dark:text-[#FAFAFA]"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="profile-degree"
                    className="mb-1 block text-[12px] font-medium text-[#0F172A] dark:text-zinc-200"
                  >
                    Target Degree
                  </label>
                  <input
                    id="profile-degree"
                    type="text"
                    value={targetDegree}
                    onChange={(e) => setTargetDegree(e.target.value)}
                    placeholder="MS Computer Science"
                    className="w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-[13px] text-[#0F172A] focus:border-indigo-500 focus:outline-none dark:border-[#27272A] dark:bg-[#09090B] dark:text-[#FAFAFA]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="profile-intake"
                    className="mb-1 block text-[12px] font-medium text-[#0F172A] dark:text-zinc-200"
                  >
                    Target Intake
                  </label>
                  <input
                    id="profile-intake"
                    type="text"
                    value={targetIntake}
                    onChange={(e) => setTargetIntake(e.target.value)}
                    placeholder="Fall 2027"
                    className="w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-[13px] text-[#0F172A] focus:border-indigo-500 focus:outline-none dark:border-[#27272A] dark:bg-[#09090B] dark:text-[#FAFAFA]"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="profile-countries"
                  className="mb-1 block text-[12px] font-medium text-[#0F172A] dark:text-zinc-200"
                >
                  Target Countries (comma-separated)
                </label>
                <input
                  id="profile-countries"
                  type="text"
                  value={targetCountries}
                  onChange={(e) => setTargetCountries(e.target.value)}
                  placeholder="USA, Germany"
                  className="w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-[13px] text-[#0F172A] focus:border-indigo-500 focus:outline-none dark:border-[#27272A] dark:bg-[#09090B] dark:text-[#FAFAFA]"
                />
              </div>

              <div>
                <label
                  htmlFor="profile-exams"
                  className="mb-1 block text-[12px] font-medium text-[#0F172A] dark:text-zinc-200"
                >
                  Target Exams (comma-separated)
                </label>
                <input
                  id="profile-exams"
                  type="text"
                  value={targetExams}
                  onChange={(e) => setTargetExams(e.target.value)}
                  placeholder="GRE, TOEFL"
                  className="w-full rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-[13px] text-[#0F172A] focus:border-indigo-500 focus:outline-none dark:border-[#27272A] dark:bg-[#09090B] dark:text-[#FAFAFA]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg border border-[#E2E8F0] px-3.5 py-2 text-[13px] font-medium text-[#64748B] hover:bg-slate-50 dark:border-[#27272A] dark:text-zinc-300 dark:hover:bg-zinc-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-[13px] font-medium text-white transition-colors hover:bg-indigo-700"
                >
                  Save Profile
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
