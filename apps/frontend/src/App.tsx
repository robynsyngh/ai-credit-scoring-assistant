import { Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { ProtectedRoute } from './components/ProtectedRoute';
import { ApplicantForm } from './pages/ApplicantForm';
import { AssessmentDetails } from './pages/AssessmentDetails';
import { Dashboard } from './pages/Dashboard';
import { FairnessDashboard } from './pages/FairnessDashboard';
import { Login } from './pages/Login';
import { WhatIfSimulator } from './pages/WhatIfSimulator';

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />

      <Route element={<ProtectedRoute />}>
        <Route element={<Layout />}>
          <Route index element={<Dashboard />} />
          <Route path="fairness" element={<FairnessDashboard />} />
          <Route path="applicants/new" element={<ApplicantForm />} />
          <Route
            path="applicants/:id/simulate"
            element={<WhatIfSimulator />}
          />
          <Route path="assessments/:id" element={<AssessmentDetails />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Route>
    </Routes>
  );
}
