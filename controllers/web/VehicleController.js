const VehicleProfileService = require('../../services/VehicleProfileService');
const DocumentService = require('../../services/DocumentService');
const { VEHICLE_DOCUMENT_TYPES, DOCUMENT_TYPE_LABELS, PERPETUAL_DOCUMENT_TYPES } = require('../../utils/constants');
const renderError = require('../../utils/renderError');

async function showList(req, res) {
    const all = await VehicleProfileService.listForUser(req.session.userId);
    res.render('vehicles/list', {
        title: 'Araçlarım',
        vehicles: all,
        stats: {
            active:   all.filter(v => v.status === 'active').length,
            pending:  all.filter(v => v.status === 'pending_docs').length,
            inactive: all.filter(v => v.status === 'inactive').length,
        },
    });
}

function showCreateForm(req, res) {
    res.render('vehicles/create', {
        title: 'Yeni Araç',
        error: null,
        formData: {},
    });
}

async function create(req, res) {
    try {
        const vehicle = await VehicleProfileService.create(req.body, req.session.userId);
        res.redirect(`/vehicles/${vehicle.id}`);
    } catch (err) {
        res.status(400).render('vehicles/create', {
            title: 'Yeni Araç',
            error: err.message,
            formData: req.body,
        });
    }
}

async function showDetail(req, res) {
    try {
        const vehicleId = parseInt(req.params.id, 10);
        const vehicle = await VehicleProfileService.getForUser(req.session.userId, vehicleId);
        const documents = await DocumentService.listForVehicle(vehicleId);

        const documentsByType = {};
        for (const doc of documents) {
            if (!documentsByType[doc.document_type]) {
                documentsByType[doc.document_type] = doc;
            }
        }

        const pendingRequest = await VehicleProfileService.getMyPendingRequest(req.session.userId, vehicleId);

        res.render('vehicles/detail', {
            title: `${vehicle.plate_number} — ${vehicle.brand} ${vehicle.model}`,
            vehicle,
            documents,
            documentsByType,
            requiredTypes: VEHICLE_DOCUMENT_TYPES,
            typeLabels: DOCUMENT_TYPE_LABELS,
            perpetualTypes: PERPETUAL_DOCUMENT_TYPES,
            pendingRequest,
        });
    } catch (err) {
        renderError(res, {
          status: 403,
          message: `Erişim hatası: ${err.message}`,
          backUrl: '/vehicles',
          backLabel: 'Araçlarım',
        });
    }
}

async function showEditForm(req, res) {
    try {
        const vehicleId = parseInt(req.params.id, 10);
        const vehicle = await VehicleProfileService.getForUser(req.session.userId, vehicleId);
        const pendingRequest = await VehicleProfileService.getMyPendingRequest(req.session.userId, vehicleId);
        res.render('vehicles/edit', {
            title: `Aracı Düzenle — ${vehicle.plate_number}`,
            vehicle,
            pendingRequest,
            error: null,
            formData: vehicle,
        });
    } catch (err) {
        renderError(res, {
          status: 403,
          message: `Erişim hatası: ${err.message}`,
          backUrl: '/vehicles',
          backLabel: 'Araçlarım',
        });
    }
}

async function updateVehicle(req, res) {
    const vehicleId = parseInt(req.params.id, 10);
    try {
        await VehicleProfileService.updateSafeFields(req.session.userId, vehicleId, {
            notes: req.body.notes,
        });

        const hasSensitiveChange =
          req.body.plate_number || req.body.brand || req.body.model ||
          req.body.year || req.body.vehicle_type || req.body.capacity;
        if (hasSensitiveChange) {
            await VehicleProfileService.requestSensitiveUpdate(req.session.userId, vehicleId, {
                plate_number:  req.body.plate_number,
                brand:         req.body.brand,
                model:         req.body.model,
                year:          req.body.year,
                vehicle_type:  req.body.vehicle_type,
                capacity:      req.body.capacity,
            });
        }
        res.redirect(`/vehicles/${vehicleId}`);
    } catch (err) {
        try {
            const vehicle = await VehicleProfileService.getForUser(req.session.userId, vehicleId);
            const pendingRequest = await VehicleProfileService.getMyPendingRequest(req.session.userId, vehicleId);
            res.status(400).render('vehicles/edit', {
                title: `Aracı Düzenle — ${vehicle.plate_number}`,
                vehicle,
                pendingRequest,
                error: err.message,
                formData: { ...vehicle, ...req.body },
            });
        } catch (innerErr) {
            renderError(res, { status: 500, message: `Hata: ${err.message}` });
        }
    }
}

async function cancelUpdateRequest(req, res) {
    try {
        await VehicleProfileService.cancelMyPendingRequest(
            req.session.userId, parseInt(req.params.reqId, 10)
        );
        res.redirect(`/vehicles/${req.params.id}`);
    } catch (err) {
        renderError(res, {
          status: 400,
          message: `İptal hatası: ${err.message}`,
          backUrl: `/vehicles/${req.params.id}`,
          backLabel: 'Geri',
        });
    }
}

async function setActive(req, res) {
    const vehicleId = parseInt(req.params.id, 10);
    const active = req.path.endsWith('/activate');
    try {
        await VehicleProfileService.setActive(req.session.userId, vehicleId, active);
        res.redirect(`/vehicles/${vehicleId}`);
    } catch (err) {
        renderError(res, {
          status: 400,
          message: `Hata: ${err.message}`,
          backUrl: `/vehicles/${vehicleId}`,
          backLabel: 'Geri',
        });
    }
}

async function deleteVehicle(req, res) {
    const vehicleId = parseInt(req.params.id, 10);
    try {
        await VehicleProfileService.softDelete(req.session.userId, vehicleId);
        res.redirect('/vehicles');
    } catch (err) {
        renderError(res, {
          status: 400,
          message: `Silme hatası: ${err.message}`,
          backUrl: `/vehicles/${vehicleId}`,
          backLabel: 'Geri',
        });
    }
}

module.exports = { showList, showCreateForm, create, showDetail, showEditForm, updateVehicle, cancelUpdateRequest, deleteVehicle, setActive };
