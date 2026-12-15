import { IconDischarge, IconEdit, IconTrash } from './Icons.jsx'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

function formatDate(iso) {
  const [year, month, day] = iso.split('-').map(Number)
  return `${day} ${MONTHS[month - 1]} ${year}`
}

export default function RegisterTable({ patients, busyId, onEdit, onDischarge, onDelete }) {
  return (
    <table className="register__table" role="table">
      <thead role="rowgroup">
        <tr role="row">
          <th scope="col" role="columnheader">Name</th>
          <th scope="col" role="columnheader">Age</th>
          <th scope="col" role="columnheader">Gender</th>
          <th scope="col" role="columnheader">Ward</th>
          <th scope="col" role="columnheader">Department</th>
          <th scope="col" role="columnheader">Doctor</th>
          <th scope="col" role="columnheader">Admission date</th>
          <th scope="col" role="columnheader">Status</th>
          <th scope="col" role="columnheader">
            <span className="visually-hidden">Actions</span>
          </th>
        </tr>
      </thead>
      <tbody role="rowgroup">
        {patients.map((patient) => (
          <tr
            key={patient.id}
            role="row"
            className={patient.status === 'Discharged' ? 'is-discharged' : undefined}
          >
            <td role="cell" className="cell-name">{patient.name}</td>
            <td role="cell" className="num" data-label="Age">{patient.age}</td>
            <td role="cell" data-label="Gender">{patient.gender}</td>
            <td role="cell" data-label="Ward">{patient.ward}</td>
            <td role="cell" data-label="Department">{patient.department}</td>
            <td role="cell" data-label="Doctor">{patient.doctor}</td>
            <td role="cell" className="cell-date" data-label="Admission date">
              {formatDate(patient.admission_date)}
            </td>
            <td role="cell" className="cell-status">
              <span className={`badge badge--${patient.status.toLowerCase()}`}>{patient.status}</span>
            </td>
            <td role="cell" className="cell-actions">
              <div className="row-actions">
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => onEdit(patient)}
                  aria-label={`Edit ${patient.name}`}
                >
                  <IconEdit />
                </button>
                {patient.status === 'Admitted' && (
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => onDischarge(patient)}
                    disabled={busyId === patient.id}
                    aria-label={`Discharge ${patient.name}`}
                  >
                    <IconDischarge />
                  </button>
                )}
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => onDelete(patient)}
                  aria-label={`Delete ${patient.name}`}
                >
                  <IconTrash />
                </button>
              </div>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
