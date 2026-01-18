import React, { useState, useEffect } from 'react';
import './App.css';
import { createClient } from '@supabase/supabase-js';

// Initialize Supabase client with your URL
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://xwmvdzbazwplgbuwccvi.supabase.co';
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_gTIbIOsZerP2tZV0n3IGPQ_iLtv6LkD';
const supabase = createClient(supabaseUrl, supabaseKey);

// Type definitions
interface Driver {
  id: string;
  name: string;
  phone: string;
  car_model: string;
  plate_number: string;
  total_owed: number;
  weekly_payment: number;
  last_payment_date: string;
  platform: 'uber' | 'bolt' | 'both';
  created_at?: string;
}

interface Payment {
  id: string;
  driver_id: string;
  amount: number;
  date: string;
  week_ending: string;
  created_at?: string;
}

function App() {
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'dashboard' | 'drivers' | 'payments'>('dashboard');
  const [showAddDriver, setShowAddDriver] = useState(false);
  const [newDriver, setNewDriver] = useState<Partial<Driver>>({
    name: '',
    phone: '',
    car_model: '',
    plate_number: '',
    total_owed: 0,
    weekly_payment: 0,
    platform: 'uber'
  });

  // Fetch drivers and payments on component mount
  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      
      // Fetch drivers
      const { data: driversData, error: driversError } = await supabase
        .from('drivers')
        .select('*')
        .order('name');

      // Fetch payments from last 30 days
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
      
      const { data: paymentsData, error: paymentsError } = await supabase
        .from('payments')
        .select('*')
        .gte('date', thirtyDaysAgo.toISOString())
        .order('date', { ascending: false });

      if (driversError) throw driversError;
      if (paymentsError) throw paymentsError;

      setDrivers(driversData || []);
      setPayments(paymentsData || []);
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  };

  // Calculate total outstanding amount
  const totalOutstanding = drivers.reduce((sum, driver) => sum + driver.total_owed, 0);

  // Get today's payments due
  const today = new Date().toISOString().split('T')[0];
  const paymentsDueToday = drivers.filter(driver => {
    const daysSinceLastPayment = Math.floor(
      (new Date().getTime() - new Date(driver.last_payment_date).getTime()) / (1000 * 60 * 60 * 24)
    );
    return daysSinceLastPayment >= 7;
  });

  // Record a payment
  const recordPayment = async (driverId: string, amount: number) => {
    try {
      const { error } = await supabase
        .from('payments')
        .insert([
          {
            driver_id: driverId,
            amount: amount,
            date: today,
            week_ending: today
          }
        ]);

      if (error) throw error;

      // Update driver's total owed and last payment date
      const driver = drivers.find(d => d.id === driverId);
      if (driver) {
        const { error: updateError } = await supabase
          .from('drivers')
          .update({
            total_owed: Math.max(0, driver.total_owed - amount),
            last_payment_date: today
          })
          .eq('id', driverId);

        if (updateError) throw updateError;
      }

      await fetchData(); // Refresh data
      alert('Payment recorded successfully!');
    } catch (error) {
      console.error('Error recording payment:', error);
      alert('Error recording payment');
    }
  };

  // Add new driver
  const addDriver = async () => {
    try {
      const { error } = await supabase
        .from('drivers')
        .insert([
          {
            ...newDriver,
            last_payment_date: today
          }
        ]);

      if (error) throw error;

      setShowAddDriver(false);
      setNewDriver({
        name: '',
        phone: '',
        car_model: '',
        plate_number: '',
        total_owed: 0,
        weekly_payment: 0,
        platform: 'uber'
      });
      await fetchData();
      alert('Driver added successfully!');
    } catch (error) {
      console.error('Error adding driver:', error);
      alert('Error adding driver');
    }
  };

  // Send daily reminder
  const sendDailyReminder = () => {
    const message = `🚗 *Daily Payment Reminder* 🚗\n\n${drivers.map(driver => 
      `*${driver.name}:* ₦${driver.total_owed.toLocaleString()} owed (Weekly: ₦${driver.weekly_payment.toLocaleString()})`
    ).join('\n')}\n\nPlease make your payments on time! 💰`;
    
    navigator.clipboard.writeText(message);
    alert('📋 Reminder message copied to clipboard! You can paste it in your WhatsApp group.');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center">
        <div className="text-xl">Loading fleet data...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-100">
      {/* Header */}
      <header className="bg-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex justify-between items-center">
            <h1 className="text-2xl font-bold text-gray-900">🚗 Fleet Manager</h1>
            <button
              onClick={sendDailyReminder}
              className="bg-green-500 hover:bg-green-600 text-white px-4 py-2 rounded-lg font-semibold flex items-center gap-2"
            >
              📋 Send Daily Reminder
            </button>
          </div>
        </div>
      </header>

      {/* Navigation */}
      <nav className="bg-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex space-x-8">
            {['dashboard', 'drivers', 'payments'].map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab as any)}
                className={`py-4 px-1 border-b-2 font-medium text-sm ${
                  activeTab === tab
                    ? 'border-blue-500 text-blue-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                {tab.charAt(0).toUpperCase() + tab.slice(1)}
              </button>
            ))}
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Add Driver Modal */}
        {showAddDriver && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-lg p-6 w-full max-w-md">
              <h3 className="text-lg font-semibold mb-4">Add New Driver</h3>
              <div className="space-y-4">
                <input
                  type="text"
                  placeholder="Driver Name"
                  value={newDriver.name}
                  onChange={(e) => setNewDriver({...newDriver, name: e.target.value})}
                  className="w-full p-2 border border-gray-300 rounded"
                />
                <input
                  type="text"
                  placeholder="Phone Number"
                  value={newDriver.phone}
                  onChange={(e) => setNewDriver({...newDriver, phone: e.target.value})}
                  className="w-full p-2 border border-gray-300 rounded"
                />
                <input
                  type="text"
                  placeholder="Car Model"
                  value={newDriver.car_model}
                  onChange={(e) => setNewDriver({...newDriver, car_model: e.target.value})}
                  className="w-full p-2 border border-gray-300 rounded"
                />
                <input
                  type="text"
                  placeholder="Plate Number"
                  value={newDriver.plate_number}
                  onChange={(e) => setNewDriver({...newDriver, plate_number: e.target.value})}
                  className="w-full p-2 border border-gray-300 rounded"
                />
                <select
                  value={newDriver.platform}
                  onChange={(e) => setNewDriver({...newDriver, platform: e.target.value as any})}
                  className="w-full p-2 border border-gray-300 rounded"
                >
                  <option value="uber">Uber</option>
                  <option value="bolt">Bolt</option>
                  <option value="both">Both</option>
                </select>
                <input
                  type="number"
                  placeholder="Total Owed"
                  value={newDriver.total_owed}
                  onChange={(e) => setNewDriver({...newDriver, total_owed: Number(e.target.value)})}
                  className="w-full p-2 border border-gray-300 rounded"
                />
                <input
                  type="number"
                  placeholder="Weekly Payment"
                  value={newDriver.weekly_payment}
                  onChange={(e) => setNewDriver({...newDriver, weekly_payment: Number(e.target.value)})}
                  className="w-full p-2 border border-gray-300 rounded"
                />
                <div className="flex gap-2">
                  <button
                    onClick={addDriver}
                    className="flex-1 bg-blue-500 text-white py-2 rounded hover:bg-blue-600"
                  >
                    Add Driver
                  </button>
                  <button
                    onClick={() => setShowAddDriver(false)}
                    className="flex-1 bg-gray-500 text-white py-2 rounded hover:bg-gray-600"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Dashboard Tab */}
        {activeTab === 'dashboard' && (
          <div className="space-y-6">
            {/* Summary Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="bg-white p-6 rounded-lg shadow">
                <h3 className="text-lg font-semibold text-gray-900">Total Drivers</h3>
                <p className="text-3xl font-bold text-blue-600">{drivers.length}</p>
              </div>
              <div className="bg-white p-6 rounded-lg shadow">
                <h3 className="text-lg font-semibold text-gray-900">Total Outstanding</h3>
                <p className="text-3xl font-bold text-red-600">₦{totalOutstanding.toLocaleString()}</p>
              </div>
              <div className="bg-white p-6 rounded-lg shadow">
                <h3 className="text-lg font-semibold text-gray-900">Payments Due Today</h3>
                <p className="text-3xl font-bold text-orange-600">{paymentsDueToday.length}</p>
              </div>
            </div>

            {/* Payments Due Today */}
            <div className="bg-white rounded-lg shadow">
              <div className="px-6 py-4 border-b border-gray-200">
                <h3 className="text-lg font-semibold">📅 Payments Due Today</h3>
              </div>
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Driver
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Car
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Amount Owed
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Weekly Payment
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Action
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {paymentsDueToday.map((driver) => (
                      <tr key={driver.id}>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="text-sm font-medium text-gray-900">{driver.name}</div>
                          <div className="text-sm text-gray-500">{driver.phone}</div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="text-sm text-gray-900">{driver.car_model}</div>
                          <div className="text-sm text-gray-500">{driver.plate_number}</div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-red-600 font-semibold">
                          ₦{driver.total_owed.toLocaleString()}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          ₦{driver.weekly_payment.toLocaleString()}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                          <button
                            onClick={() => recordPayment(driver.id, driver.weekly_payment)}
                            className="bg-green-500 hover:bg-green-600 text-white px-3 py-1 rounded text-sm"
                          >
                            💰 Record Payment
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* Drivers Tab */}
        {activeTab === 'drivers' && (
          <div className="bg-white rounded-lg shadow">
            <div className="px-6 py-4 border-b border-gray-200 flex justify-between items-center">
              <h3 className="text-lg font-semibold">All Drivers</h3>
              <button 
                onClick={() => setShowAddDriver(true)}
                className="bg-blue-500 hover:bg-blue-600 text-white px-4 py-2 rounded-lg"
              >
                + Add Driver
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Driver
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Car Details
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Platform
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Amount Owed
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Weekly Payment
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {drivers.map((driver) => (
                    <tr key={driver.id}>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm font-medium text-gray-900">{driver.name}</div>
                        <div className="text-sm text-gray-500">{driver.phone}</div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm text-gray-900">{driver.car_model}</div>
                        <div className="text-sm text-gray-500">{driver.plate_number}</div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                          driver.platform === 'uber' ? 'bg-black text-white' :
                          driver.platform === 'bolt' ? 'bg-green-500 text-white' :
                          'bg-purple-500 text-white'
                        }`}>
                          {driver.platform}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-red-600 font-semibold">
                        ₦{driver.total_owed.toLocaleString()}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        ₦{driver.weekly_payment.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Payments Tab */}
        {activeTab === 'payments' && (
          <div className="bg-white rounded-lg shadow">
            <div className="px-6 py-4 border-b border-gray-200">
              <h3 className="text-lg font-semibold">Recent Payments</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Date
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Driver
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Amount
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {payments.map((payment) => {
                    const driver = drivers.find(d => d.id === payment.driver_id);
                    return (
                      <tr key={payment.id}>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          {new Date(payment.date).toLocaleDateString()}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          {driver?.name || 'Unknown Driver'}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-green-600 font-semibold">
                          ₦{payment.amount.toLocaleString()}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default App;